-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1 (lo usa la pantalla en el paso 3)
-- Proposito: Empleados como personal: listar y guardar sin contrasena ni rol, con el permiso
--            `empleados`; el sueldo solo con `ver_sueldos`.
-- Requiere:  01, 04, 05
-- Rollback:  99_rollback_usuarios_roles_permisos.sql (devuelve admin_listar_empleados del 017)
-- Verificar: la consulta del final: admin_listar_empleados(uuid) y
--            admin_guardar_empleado(7 argumentos) con EXECUTE para anon.
-- admin_listar_empleados cambia lo que devuelve: se borra y se crea en una transaccion. La
-- version vieja de admin_guardar_empleado (9 argumentos, con rol y contrasena) sigue hasta el
-- script 08 para que la pantalla de hoy no se rompa antes del paso 3.

begin;

drop function if exists public.admin_listar_empleados(uuid);

-- sueldo_semanal sale nulo sin `ver_sueldos`. es_usuario / usuario_activo: si entra al sistema.
create function public.admin_listar_empleados(p_token uuid)
returns table (
  id uuid, numero_empleado text, nombre text, telefono text, sueldo_semanal numeric,
  activo boolean, es_usuario boolean, usuario_activo boolean, created_at timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
declare
  v_quien uuid := public.sesion_con_permiso(p_token, 'empleados');
  v_sueldos boolean := 'ver_sueldos' = any(public.permisos_de_empleado(v_quien));
begin
  return query
  select e.id, e.numero_empleado, e.nombre, e.telefono,
         case when v_sueldos then e.sueldo_semanal end,
         e.activo, u.id is not null, coalesce(u.activo, false), e.created_at
    from public.empleados e
    left join public.usuarios u on u.empleado_id = e.id
   order by e.activo desc, e.nombre, e.numero_empleado;
end;
$function$;

revoke all on function public.admin_listar_empleados(uuid) from public;
grant execute on function public.admin_listar_empleados(uuid) to anon;

-- p_id nulo = alta. Sin `ver_sueldos` el sueldo que llegue se ignora: en un alta queda en 0 y
-- en un cambio se conserva. Desactivar a un empleado cierra sus sesiones (y, por ser usuario,
-- ya no entra: iniciar_sesion pide el empleado activo).
create or replace function public.admin_guardar_empleado(
  p_token uuid, p_id uuid, p_numero text, p_nombre text, p_telefono text,
  p_sueldo_semanal numeric, p_activo boolean
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_quien    uuid := public.sesion_con_permiso(p_token, 'empleados');
  v_sueldos  boolean := 'ver_sueldos' = any(public.permisos_de_empleado(v_quien));
  v_numero   text := trim(coalesce(p_numero, ''));
  v_nombre   text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_telefono text := nullif(trim(coalesce(p_telefono, '')), '');
  v_activo   boolean := coalesce(p_activo, true);
  v_antes    public.empleados;
  v_sueldo   numeric;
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

  if v_sueldos and (p_sueldo_semanal is null or p_sueldo_semanal < 0) then
    raise exception 'El sueldo semanal no puede estar vacío ni ser negativo';
  end if;

  if exists (select 1 from public.empleados
              where numero_empleado = v_numero and id is distinct from p_id) then
    raise exception 'El número de empleado % ya está en uso', v_numero;
  end if;

  if p_id is null then
    insert into public.empleados (numero_empleado, nombre, telefono, sueldo_semanal, activo)
    values (v_numero, v_nombre, v_telefono,
            case when v_sueldos then round(p_sueldo_semanal, 2) else 0 end, v_activo)
    returning id into v_id;

    insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, despues)
    select v_quien, 'empleados', v_id::text, 'alta',
           to_jsonb(e) - 'password_hash' - 'rol_sistema_id'
      from public.empleados e where e.id = v_id;

    return v_id;
  end if;

  select * into v_antes from public.empleados where id = p_id for update;
  if not found then
    raise exception 'El empleado ya no existe';
  end if;

  if p_id = v_quien and not v_activo then
    raise exception 'No puedes desactivarte a ti mismo';
  end if;

  v_sueldo := case when v_sueldos then round(p_sueldo_semanal, 2) else v_antes.sueldo_semanal end;

  update public.empleados
     set numero_empleado = v_numero,
         nombre          = v_nombre,
         telefono        = v_telefono,
         sueldo_semanal  = v_sueldo,
         activo          = v_activo
   where id = p_id;

  if not v_activo then
    update public.sesiones_empleado
       set cerrada_at = now()
     where empleado_id = p_id and cerrada_at is null;
  end if;

  perform public.revisar_quien_administra();

  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
  select v_quien, 'empleados', p_id::text, 'cambio',
         to_jsonb(v_antes) - 'password_hash' - 'rol_sistema_id',
         to_jsonb(e) - 'password_hash' - 'rol_sistema_id'
    from public.empleados e where e.id = p_id;

  return p_id;
end;
$function$;

revoke all on function public.admin_guardar_empleado(uuid, uuid, text, text, text, numeric, boolean) from public;
grant execute on function public.admin_guardar_empleado(uuid, uuid, text, text, text, numeric, boolean) to anon;

commit;

-- Verificar
select p.proname, pg_get_function_identity_arguments(p.oid) as argumentos,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('admin_listar_empleados', 'admin_guardar_empleado')
 order by p.proname, argumentos;
