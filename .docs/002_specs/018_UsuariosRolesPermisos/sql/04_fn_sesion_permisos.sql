-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1
-- Proposito: permisos efectivos de un empleado, revision de permiso por token, login contra
--            usuarios (trae los permisos) y admin_de_sesion = permiso de catalogos.
-- Requiere:  01, 02, 03
-- Rollback:  99_rollback_usuarios_roles_permisos.sql (devuelve las versiones del 017)
-- Verificar: la consulta del final: iniciar_sesion con EXECUTE para anon; permisos_de_empleado,
--            sesion_con_permiso y admin_de_sesion sin el; las 4 security definer.
-- iniciar_sesion cambia lo que devuelve (agrega `permisos`): se borra y se crea de nuevo dentro
-- de una transaccion. La app de antes del paso 2 sigue entrando: las columnas que ya leia no
-- cambian.

begin;

-- Interna. Permisos del rol + extras, solo si el usuario, su empleado y su rol estan activos.
-- Sin usuario activo devuelve un arreglo vacio.
create or replace function public.permisos_de_empleado(p_empleado_id uuid)
returns text[]
language sql
stable
security definer
set search_path to 'public'
as $function$
  with activo as (
    select u.id as usuario_id, u.rol_id
      from public.usuarios u
      join public.empleados e     on e.id = u.empleado_id
      join public.roles_sistema r on r.id = u.rol_id
     where u.empleado_id = p_empleado_id
       and u.activo and e.activo and r.activo
  )
  select coalesce(array_agg(distinct x.permiso order by x.permiso), '{}'::text[])
    from (
      select rp.permiso from activo a join public.rol_permisos rp on rp.rol_id = a.rol_id
      union
      select up.permiso from activo a join public.usuario_permisos up on up.usuario_id = a.usuario_id
    ) x;
$function$;

revoke all on function public.permisos_de_empleado(uuid) from public;
revoke all on function public.permisos_de_empleado(uuid) from anon, authenticated;

-- Interna. La llaman las RPC que escriben algo delicado: devuelve el empleado de la sesion o
-- lanza error. Un usuario desactivado (o su empleado o su rol) cuenta como sesion vencida.
create or replace function public.sesion_con_permiso(p_token uuid, p_permiso text)
returns uuid
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_empleado uuid;
  v_permisos text[];
  v_nombre   text;
begin
  select s.empleado_id into v_empleado
    from public.sesiones_empleado s
   where s.token = p_token
     and s.cerrada_at is null
     and s.expira_at > now();

  v_permisos := case when v_empleado is null then '{}'::text[]
                     else public.permisos_de_empleado(v_empleado) end;

  if cardinality(v_permisos) = 0 then
    raise exception 'Tu sesión venció: vuelve a entrar';
  end if;

  if not (p_permiso = any(v_permisos)) then
    select p.nombre into v_nombre from public.permisos p where p.clave = p_permiso;
    raise exception 'Tu usuario no tiene el permiso "%"', coalesce(v_nombre, p_permiso);
  end if;

  return v_empleado;
end;
$function$;

revoke all on function public.sesion_con_permiso(uuid, text) from public;
revoke all on function public.sesion_con_permiso(uuid, text) from anon, authenticated;

-- Desde el 018 "admin" de catalogos es el permiso `catalogos`. La usan solo las siete RPC de
-- catalogos del plan 017; asi no se reescriben.
create or replace function public.admin_de_sesion(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  return public.sesion_con_permiso(p_token, 'catalogos');
end;
$function$;

revoke all on function public.admin_de_sesion(uuid) from public;
revoke all on function public.admin_de_sesion(uuid) from anon, authenticated;

-- Login: numero de empleado + contrasena del usuario. Devuelve lo de antes mas `permisos`.
-- `rol_sistema_id` y `rol` salen del usuario, ya no del empleado.
drop function if exists public.iniciar_sesion(text, text);

create function public.iniciar_sesion(p_numero text, p_password text)
returns table (
  id uuid, numero_empleado text, nombre text, telefono text,
  rol_sistema_id uuid, rol text, token uuid, expira_at timestamptz, permisos text[]
)
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
#variable_conflict use_column
declare
  v_id       uuid;
  v_numero   text;
  v_nombre   text;
  v_telefono text;
  v_rol_id   uuid;
  v_rol      text;
  v_token    uuid;
  v_expira   timestamptz;
begin
  -- Variables sueltas: un select ... into no mezcla una variable de fila con otras.
  select e.id, e.numero_empleado, e.nombre, e.telefono, r.id, r.nombre
    into v_id, v_numero, v_nombre, v_telefono, v_rol_id, v_rol
    from public.empleados e
    join public.usuarios u      on u.empleado_id = e.id
    join public.roles_sistema r on r.id = u.rol_id
   where e.numero_empleado = trim(p_numero)
     and e.activo and u.activo and r.activo
     and u.password_hash = extensions.crypt(p_password, u.password_hash);

  if not found then
    return;
  end if;

  -- Limpieza: las sesiones vencidas o cerradas de este empleado ya no sirven.
  delete from public.sesiones_empleado s
   where s.empleado_id = v_id
     and (s.expira_at < now() or s.cerrada_at is not null);

  insert into public.sesiones_empleado as s (empleado_id, expira_at)
  values (v_id, now() + interval '16 hours')
  returning s.token, s.expira_at into v_token, v_expira;

  return query
  select v_id, v_numero, v_nombre, v_telefono,
         v_rol_id, v_rol, v_token, v_expira, public.permisos_de_empleado(v_id);
end;
$function$;

revoke all on function public.iniciar_sesion(text, text) from public;
grant execute on function public.iniciar_sesion(text, text) to anon;

commit;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer,
       p.proconfig as config
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('iniciar_sesion', 'permisos_de_empleado', 'sesion_con_permiso', 'admin_de_sesion')
 order by p.proname;
