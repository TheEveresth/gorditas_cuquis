-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      017_CatalogosAdmin    Paso: 1
-- Proposito: iniciar y cerrar una sesion con token, validar que el token es de un admin y
--            exponer solo id y nombre de los empleados.
-- Requiere:  01
-- Rollback:  99_rollback_catalogos_admin.sql
-- Verificar: la consulta del final lista iniciar_sesion, cerrar_sesion y nombres_empleados con
--            EXECUTE para anon, y admin_de_sesion sin el.

-- Igual que login_empleado (que sigue existiendo hasta el script 05), mas el rol y un token
-- que vence a las 16 horas. Si la contrasena no coincide no devuelve filas.
create or replace function public.iniciar_sesion(p_numero text, p_password text)
returns table (
  id uuid, numero_empleado text, nombre text, telefono text,
  rol_sistema_id uuid, rol text, token uuid, expira_at timestamptz
)
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
#variable_conflict use_column
declare
  v_emp    public.empleados;
  v_rol    text;
  v_token  uuid;
  v_expira timestamptz;
begin
  select e.* into v_emp
    from public.empleados e
   where e.numero_empleado = trim(p_numero)
     and e.activo
     and e.password_hash = extensions.crypt(p_password, e.password_hash);

  if not found then
    return;
  end if;

  select r.nombre into v_rol from public.roles_sistema r where r.id = v_emp.rol_sistema_id;

  -- Limpieza: las sesiones vencidas o cerradas de este empleado ya no sirven.
  delete from public.sesiones_empleado s
   where s.empleado_id = v_emp.id
     and (s.expira_at < now() or s.cerrada_at is not null);

  insert into public.sesiones_empleado as s (empleado_id, expira_at)
  values (v_emp.id, now() + interval '16 hours')
  returning s.token, s.expira_at into v_token, v_expira;

  return query
  select v_emp.id, v_emp.numero_empleado, v_emp.nombre, v_emp.telefono,
         v_emp.rol_sistema_id, v_rol, v_token, v_expira;
end;
$function$;

revoke all on function public.iniciar_sesion(text, text) from public;
grant execute on function public.iniciar_sesion(text, text) to anon;

-- Al salir. Un token que no existe o ya estaba cerrado no es error.
create or replace function public.cerrar_sesion(p_token uuid)
returns void
language sql
security definer
set search_path to 'public'
as $function$
  update public.sesiones_empleado
     set cerrada_at = now()
   where token = p_token
     and cerrada_at is null;
$function$;

revoke all on function public.cerrar_sesion(uuid) from public;
grant execute on function public.cerrar_sesion(uuid) to anon;

-- Interna: la llaman las RPC admin_* (03 y 04). Devuelve el id del admin o lanza error.
-- Sin EXECUTE para anon: desde el navegador no sirve para adivinar tokens.
create or replace function public.admin_de_sesion(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_empleado uuid;
  v_rol      text;
begin
  select s.empleado_id, r.nombre into v_empleado, v_rol
    from public.sesiones_empleado s
    join public.empleados e on e.id = s.empleado_id
    left join public.roles_sistema r on r.id = e.rol_sistema_id
   where s.token = p_token
     and s.cerrada_at is null
     and s.expira_at > now()
     and e.activo;

  if v_empleado is null then
    raise exception 'Tu sesión venció: vuelve a entrar';
  end if;

  if v_rol is distinct from 'admin' then
    raise exception 'Solo un administrador puede hacer este cambio';
  end if;

  return v_empleado;
end;
$function$;

revoke all on function public.admin_de_sesion(uuid) from public;
revoke all on function public.admin_de_sesion(uuid) from anon, authenticated;

-- Para mostrar nombres en el corte y el Historial. Solo id y nombre: ni el numero (es el
-- usuario del login), ni el sueldo, ni el hash. Incluye inactivos: el historial los cita.
create or replace function public.nombres_empleados()
returns table (id uuid, nombre text)
language sql
security definer
set search_path to 'public'
as $function$
  select e.id, e.nombre from public.empleados e order by e.nombre;
$function$;

revoke all on function public.nombres_empleados() from public;
grant execute on function public.nombres_empleados() to anon;

-- Verificar
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       p.prosecdef as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('iniciar_sesion', 'cerrar_sesion', 'admin_de_sesion', 'nombres_empleados')
 order by p.proname;
