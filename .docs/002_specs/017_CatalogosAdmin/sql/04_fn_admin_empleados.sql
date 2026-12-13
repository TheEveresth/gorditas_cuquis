-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      017_CatalogosAdmin    Paso: 1
-- Proposito: listar empleados y darlos de alta, cambiarlos, desactivarlos o ponerles
--            contrasena nueva, solo con un token de admin.
-- Requiere:  01, 02
-- Rollback:  99_rollback_catalogos_admin.sql
-- Verificar: la consulta del final lista las 2 funciones con EXECUTE para anon.

-- empleados sigue sin SELECT para anon: el admin la ve por aqui, sin password_hash.
create or replace function public.admin_listar_empleados(p_token uuid)
returns table (
  id uuid, numero_empleado text, nombre text, telefono text, rol text,
  sueldo_semanal numeric, activo boolean, created_at timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  perform public.admin_de_sesion(p_token);

  return query
  select e.id, e.numero_empleado, e.nombre, e.telefono, r.nombre,
         e.sueldo_semanal, e.activo, e.created_at
    from public.empleados e
    left join public.roles_sistema r on r.id = e.rol_sistema_id
   order by e.activo desc, e.nombre;
end;
$function$;

revoke all on function public.admin_listar_empleados(uuid) from public;
grant execute on function public.admin_listar_empleados(uuid) to anon;

-- p_id nulo = alta (p_password obligatoria). Con p_id, p_password nula o vacia deja la
-- contrasena como estaba; con texto, la reemplaza.
-- Reglas: nadie se desactiva ni se quita el rol de admin a si mismo, y siempre queda al menos
-- un admin activo. Al desactivar a alguien se cierran sus sesiones.
create or replace function public.admin_guardar_empleado(
  p_token uuid, p_id uuid, p_numero text, p_nombre text, p_telefono text, p_rol text,
  p_sueldo_semanal numeric, p_activo boolean, p_password text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_admin    uuid := public.admin_de_sesion(p_token);
  v_numero   text := trim(coalesce(p_numero, ''));
  v_nombre   text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_telefono text := nullif(trim(coalesce(p_telefono, '')), '');
  v_activo   boolean := coalesce(p_activo, true);
  v_password text := nullif(p_password, '');
  v_rol_id   uuid;
  v_antes    public.empleados;
  v_id       uuid;
begin
  if v_numero = '' then
    raise exception 'Escribe el número de empleado';
  end if;

  if v_nombre = '' then
    raise exception 'Escribe el nombre';
  end if;

  if v_telefono is not null and v_telefono !~ '^[0-9]{1,10}$' then
    raise exception 'El teléfono lleva solo números, máximo 10';
  end if;

  select r.id into v_rol_id from public.roles_sistema r where r.nombre = p_rol;
  if v_rol_id is null then
    raise exception 'Elige el rol: admin o cajero';
  end if;

  if p_sueldo_semanal is null or p_sueldo_semanal < 0 then
    raise exception 'El sueldo semanal no puede estar vacío ni ser negativo';
  end if;

  if v_password is not null and length(v_password) < 4 then
    raise exception 'La contraseña debe tener al menos 4 caracteres';
  end if;

  if exists (select 1 from public.empleados
              where numero_empleado = v_numero and id is distinct from p_id) then
    raise exception 'El número de empleado % ya está en uso', v_numero;
  end if;

  if p_id is null then
    if v_password is null then
      raise exception 'Escribe la contraseña inicial';
    end if;

    insert into public.empleados
      (numero_empleado, nombre, telefono, rol_sistema_id, sueldo_semanal, activo, password_hash)
    values
      (v_numero, v_nombre, v_telefono, v_rol_id, round(p_sueldo_semanal, 2), v_activo,
       extensions.crypt(v_password, extensions.gen_salt('bf', 10)))
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_admin, 'empleados', v_id::text, 'alta', to_jsonb(e) - 'password_hash'
      from public.empleados e where e.id = v_id;

    return v_id;
  end if;

  select * into v_antes from public.empleados where id = p_id for update;
  if not found then
    raise exception 'El empleado ya no existe';
  end if;

  if p_id = v_admin and (not v_activo or p_rol <> 'admin') then
    raise exception 'No puedes desactivarte ni quitarte el rol de administrador';
  end if;

  -- Si este empleado es admin activo y deja de serlo, debe quedar otro.
  if (not v_activo or p_rol <> 'admin')
     and v_antes.activo
     and v_antes.rol_sistema_id = (select r.id from public.roles_sistema r where r.nombre = 'admin')
     and not exists (
       select 1 from public.empleados e
         join public.roles_sistema r on r.id = e.rol_sistema_id
        where r.nombre = 'admin' and e.activo and e.id <> p_id
     ) then
    raise exception 'Debe quedar al menos un administrador activo';
  end if;

  update public.empleados
     set numero_empleado = v_numero,
         nombre          = v_nombre,
         telefono        = v_telefono,
         rol_sistema_id  = v_rol_id,
         sueldo_semanal  = round(p_sueldo_semanal, 2),
         activo          = v_activo,
         password_hash   = case when v_password is null then password_hash
                                else extensions.crypt(v_password, extensions.gen_salt('bf', 10)) end
   where id = p_id;

  if not v_activo then
    update public.sesiones_empleado
       set cerrada_at = now()
     where empleado_id = p_id and cerrada_at is null;
  end if;

  -- La contrasena nueva se anota sin valores: solo que cambio.
  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
  select v_admin, 'empleados', p_id::text, 'cambio',
         to_jsonb(v_antes) - 'password_hash',
         (to_jsonb(e) - 'password_hash')
           || case when v_password is null then '{}'::jsonb
                   else jsonb_build_object('password', 'cambiada') end
    from public.empleados e where e.id = p_id;

  return p_id;
end;
$function$;

revoke all on function public.admin_guardar_empleado(uuid, uuid, text, text, text, text, numeric, boolean, text) from public;
grant execute on function public.admin_guardar_empleado(uuid, uuid, text, text, text, text, numeric, boolean, text) to anon;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('admin_listar_empleados', 'admin_guardar_empleado')
 order by p.proname;
