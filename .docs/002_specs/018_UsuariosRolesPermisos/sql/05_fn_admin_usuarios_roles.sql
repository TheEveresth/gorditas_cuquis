-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1
-- Proposito: listar y guardar usuarios y roles con token y permiso; candado para no dejar el
--            sistema sin quien administre usuarios y roles.
-- Requiere:  01, 02, 03, 04
-- Rollback:  99_rollback_usuarios_roles_permisos.sql
-- Verificar: la consulta del final: las 5 admin_* con EXECUTE para anon y
--            revisar_quien_administra sin el; todas security definer.

-- Interna. Despues de guardar un usuario o un rol: debe quedar al menos un usuario activo (con
-- empleado y rol activos) que tenga `usuarios` y `roles`. Si no, error y no se guarda nada.
create or replace function public.revisar_quien_administra()
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not exists (
    select 1
      from public.usuarios u
     where public.permisos_de_empleado(u.empleado_id) @> array['usuarios', 'roles']
  ) then
    raise exception 'Debe quedar al menos un usuario activo que pueda administrar usuarios y roles';
  end if;
end;
$function$;

revoke all on function public.revisar_quien_administra() from public;
revoke all on function public.revisar_quien_administra() from anon, authenticated;

-- ---------------------------------------------------------------- usuarios

create or replace function public.admin_listar_usuarios(p_token uuid)
returns table (
  id uuid, empleado_id uuid, numero_empleado text, nombre text, empleado_activo boolean,
  rol_id uuid, rol text, activo boolean, permisos_extra text[], created_at timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  perform public.sesion_con_permiso(p_token, 'usuarios');

  return query
  select u.id, e.id, e.numero_empleado, e.nombre, e.activo,
         r.id, r.nombre, u.activo,
         coalesce((select array_agg(up.permiso order by up.permiso)
                     from public.usuario_permisos up where up.usuario_id = u.id), '{}'::text[]),
         u.created_at
    from public.usuarios u
    join public.empleados e     on e.id = u.empleado_id
    join public.roles_sistema r on r.id = u.rol_id
   order by u.activo desc, e.nombre, e.numero_empleado;
end;
$function$;

revoke all on function public.admin_listar_usuarios(uuid) from public;
grant execute on function public.admin_listar_usuarios(uuid) to anon;

-- Para el alta: empleados activos que todavia no son usuarios. Con numero, para distinguir a
-- las que se llaman igual.
create or replace function public.admin_empleados_sin_usuario(p_token uuid)
returns table (id uuid, numero_empleado text, nombre text)
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  perform public.sesion_con_permiso(p_token, 'usuarios');

  return query
  select e.id, e.numero_empleado, e.nombre
    from public.empleados e
   where e.activo
     and not exists (select 1 from public.usuarios u where u.empleado_id = e.id)
   order by e.nombre, e.numero_empleado;
end;
$function$;

revoke all on function public.admin_empleados_sin_usuario(uuid) from public;
grant execute on function public.admin_empleados_sin_usuario(uuid) to anon;

-- p_id nulo = alta (p_empleado_id y p_password obligatorios). Con p_id: el empleado no cambia;
-- p_password nula o vacia deja la contrasena; p_permisos_extra nulo deja los extras como estan,
-- un arreglo (aunque este vacio) los reemplaza. Los extras que ya trae el rol no se guardan.
create or replace function public.admin_guardar_usuario(
  p_token uuid, p_id uuid, p_empleado_id uuid, p_rol_id uuid, p_activo boolean,
  p_password text, p_permisos_extra text[]
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_admin    uuid := public.sesion_con_permiso(p_token, 'usuarios');
  v_activo   boolean := coalesce(p_activo, true);
  v_password text := nullif(p_password, '');
  v_antes    public.usuarios;
  v_extras_a text[];
  v_id       uuid;
begin
  if not exists (select 1 from public.roles_sistema r where r.id = p_rol_id and r.activo) then
    raise exception 'Elige un rol activo';
  end if;

  if v_password is not null and length(v_password) < 4 then
    raise exception 'La contraseña debe tener al menos 4 caracteres';
  end if;

  if p_permisos_extra is not null
     and exists (select 1 from unnest(p_permisos_extra) x(clave)
                  where not exists (select 1 from public.permisos p where p.clave = x.clave)) then
    raise exception 'Hay un permiso que no existe';
  end if;

  if p_id is null then
    if not exists (select 1 from public.empleados e where e.id = p_empleado_id and e.activo) then
      raise exception 'Elige un empleado activo';
    end if;
    if exists (select 1 from public.usuarios u where u.empleado_id = p_empleado_id) then
      raise exception 'Ese empleado ya es usuario';
    end if;
    if v_password is null then
      raise exception 'Escribe la contraseña inicial';
    end if;

    insert into public.usuarios (empleado_id, password_hash, rol_id, activo)
    values (p_empleado_id, extensions.crypt(v_password, extensions.gen_salt('bf', 10)),
            p_rol_id, v_activo)
    returning id into v_id;
  else
    select * into v_antes from public.usuarios where id = p_id for update;
    if not found then
      raise exception 'El usuario ya no existe';
    end if;
    if p_empleado_id is not null and p_empleado_id <> v_antes.empleado_id then
      raise exception 'Un usuario no cambia de empleado';
    end if;
    if v_antes.empleado_id = v_admin and not v_activo then
      raise exception 'No puedes desactivarte a ti mismo';
    end if;

    select coalesce(array_agg(permiso order by permiso), '{}'::text[]) into v_extras_a
      from public.usuario_permisos where usuario_id = p_id;

    update public.usuarios
       set rol_id        = p_rol_id,
           activo        = v_activo,
           password_hash = case when v_password is null then password_hash
                                else extensions.crypt(v_password, extensions.gen_salt('bf', 10)) end
     where id = p_id;
    v_id := p_id;

    if not v_activo then
      update public.sesiones_empleado
         set cerrada_at = now()
       where empleado_id = v_antes.empleado_id and cerrada_at is null;
    end if;
  end if;

  if p_permisos_extra is not null then
    delete from public.usuario_permisos where usuario_id = v_id;
    insert into public.usuario_permisos (usuario_id, permiso)
    select distinct v_id, x.clave
      from unnest(p_permisos_extra) x(clave)
     where not exists (select 1 from public.rol_permisos rp
                        where rp.rol_id = p_rol_id and rp.permiso = x.clave);
  end if;

  perform public.revisar_quien_administra();

  -- Bitacora sin el hash: solo que la contrasena cambio.
  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
  select v_admin, 'usuarios', v_id::text,
         case when p_id is null then 'alta' else 'cambio' end,
         case when p_id is null then null
              else (to_jsonb(v_antes) - 'password_hash')
                   || jsonb_build_object('permisos_extra', v_extras_a) end,
         (to_jsonb(u) - 'password_hash')
           || jsonb_build_object('permisos_extra',
                coalesce((select array_agg(up.permiso order by up.permiso)
                            from public.usuario_permisos up where up.usuario_id = v_id), '{}'::text[]))
           || case when p_id is not null and v_password is not null
                   then jsonb_build_object('password', 'cambiada') else '{}'::jsonb end
    from public.usuarios u where u.id = v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_usuario(uuid, uuid, uuid, uuid, boolean, text, text[]) from public;
grant execute on function public.admin_guardar_usuario(uuid, uuid, uuid, uuid, boolean, text, text[]) to anon;

-- ---------------------------------------------------------------- roles

-- La pantalla de Usuarios tambien la necesita (para el selector de rol y saber que trae cada
-- uno): basta con `roles` o con `usuarios`.
create or replace function public.admin_listar_roles(p_token uuid)
returns table (
  id uuid, nombre text, descripcion text, activo boolean, permisos text[], usuarios_activos integer
)
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  begin
    perform public.sesion_con_permiso(p_token, 'roles');
  exception when others then
    perform public.sesion_con_permiso(p_token, 'usuarios');
  end;

  return query
  select r.id, r.nombre, r.descripcion, r.activo,
         coalesce((select array_agg(rp.permiso order by rp.permiso)
                     from public.rol_permisos rp where rp.rol_id = r.id), '{}'::text[]),
         (select count(*)::integer from public.usuarios u where u.rol_id = r.id and u.activo)
    from public.roles_sistema r
   order by r.activo desc, r.nombre;
end;
$function$;

revoke all on function public.admin_listar_roles(uuid) from public;
grant execute on function public.admin_listar_roles(uuid) to anon;

-- p_id nulo = alta. p_permisos reemplaza los permisos del rol (al menos uno).
create or replace function public.admin_guardar_rol(
  p_token uuid, p_id uuid, p_nombre text, p_descripcion text, p_activo boolean, p_permisos text[]
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin    uuid := public.sesion_con_permiso(p_token, 'roles');
  v_nombre   text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_activo   boolean := coalesce(p_activo, true);
  v_antes    public.roles_sistema;
  v_perm_a   text[];
  v_id       uuid;
begin
  if v_nombre = '' then
    raise exception 'Escribe el nombre del rol';
  end if;

  if exists (select 1 from public.roles_sistema
              where lower(nombre) = lower(v_nombre) and id is distinct from p_id) then
    raise exception 'Ya existe un rol que se llama "%"', v_nombre;
  end if;

  if p_permisos is null or cardinality(p_permisos) = 0 then
    raise exception 'Marca al menos un permiso';
  end if;

  if exists (select 1 from unnest(p_permisos) x(clave)
              where not exists (select 1 from public.permisos p where p.clave = x.clave)) then
    raise exception 'Hay un permiso que no existe';
  end if;

  if p_id is null then
    insert into public.roles_sistema (nombre, descripcion, activo)
    values (v_nombre, nullif(trim(coalesce(p_descripcion, '')), ''), v_activo)
    returning id into v_id;
  else
    select * into v_antes from public.roles_sistema where id = p_id for update;
    if not found then
      raise exception 'El rol ya no existe';
    end if;

    if not v_activo and exists (select 1 from public.usuarios u where u.rol_id = p_id and u.activo) then
      raise exception 'Tiene usuarios activos: cámbialos de rol o desactívalos primero';
    end if;

    select coalesce(array_agg(permiso order by permiso), '{}'::text[]) into v_perm_a
      from public.rol_permisos where rol_id = p_id;

    update public.roles_sistema
       set nombre = v_nombre,
           descripcion = nullif(trim(coalesce(p_descripcion, '')), ''),
           activo = v_activo
     where id = p_id;
    v_id := p_id;
  end if;

  delete from public.rol_permisos where rol_id = v_id;
  insert into public.rol_permisos (rol_id, permiso)
  select distinct v_id, x.clave from unnest(p_permisos) x(clave);

  -- Un extra de usuario que ahora ya trae el rol sobra.
  delete from public.usuario_permisos up
   using public.usuarios u
   where up.usuario_id = u.id and u.rol_id = v_id
     and up.permiso = any(p_permisos);

  perform public.revisar_quien_administra();

  insert into public.bitacora_catalogos (empleado_id, tabla, registro, accion, antes, despues)
  select v_admin, 'roles_sistema', v_id::text,
         case when p_id is null then 'alta' else 'cambio' end,
         case when p_id is null then null
              else to_jsonb(v_antes) || jsonb_build_object('permisos', v_perm_a) end,
         to_jsonb(r) || jsonb_build_object('permisos',
           (select array_agg(rp.permiso order by rp.permiso)
              from public.rol_permisos rp where rp.rol_id = v_id))
    from public.roles_sistema r where r.id = v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_guardar_rol(uuid, uuid, text, text, boolean, text[]) from public;
grant execute on function public.admin_guardar_rol(uuid, uuid, text, text, boolean, text[]) to anon;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('revisar_quien_administra', 'admin_listar_usuarios', 'admin_empleados_sin_usuario',
                     'admin_guardar_usuario', 'admin_listar_roles', 'admin_guardar_rol')
 order by p.proname;
