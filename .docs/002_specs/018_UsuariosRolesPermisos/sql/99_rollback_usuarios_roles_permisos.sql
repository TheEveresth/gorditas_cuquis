-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: rollback
-- Proposito: deshacer 07 a 01 y dejar la sesion como en el plan 017.
-- Requiere:  que la app vuelva a la version anterior al paso 2 del 018 ANTES de correrlo, y que
--            NO se haya corrido 08 (despues de 08 el rol y la contrasena ya no estan en
--            empleados: no hay vuelta sin respaldo).
-- Rollback:  irreversible: borra los usuarios (y las contrasenas nuevas que se hayan puesto
--            desde Usuarios), los permisos y lo que lleva cada rol. Los roles creados desde
--            Roles se quedan en roles_sistema, sin permisos. Respaldo previo si se quiere
--            conservar algo.
-- Verificar: la consulta del final no devuelve filas.
-- DESPUES de este script, correr otra vez, en este orden, los del plan 017:
--   017/sql/02_fn_sesion.sql            (iniciar_sesion y admin_de_sesion de antes)
--   017/sql/04_fn_admin_empleados.sql   (admin_listar_empleados de antes)

begin;

-- 07
drop function if exists public.cancelar_pedido(uuid, uuid, text, text, text, text);

-- 06
drop function if exists public.admin_guardar_empleado(uuid, uuid, text, text, text, numeric, boolean);
drop function if exists public.admin_listar_empleados(uuid);

-- 05
drop function if exists public.admin_guardar_rol(uuid, uuid, text, text, boolean, text[]);
drop function if exists public.admin_listar_roles(uuid);
drop function if exists public.admin_guardar_usuario(uuid, uuid, uuid, uuid, boolean, text, text[]);
drop function if exists public.admin_empleados_sin_usuario(uuid);
drop function if exists public.admin_listar_usuarios(uuid);
drop function if exists public.revisar_quien_administra();

-- 04 (iniciar_sesion y admin_de_sesion las devuelve 017/sql/02)
drop function if exists public.iniciar_sesion(text, text);
drop function if exists public.admin_de_sesion(uuid);
drop function if exists public.sesion_con_permiso(uuid, text);
drop function if exists public.permisos_de_empleado(uuid);

-- 03, 02 y 01
drop table if exists public.usuario_permisos;
drop table if exists public.usuarios;
drop table if exists public.rol_permisos;
drop table if exists public.permisos;
alter table public.roles_sistema drop column if exists activo;

-- password_hash vuelve a ser obligatoria solo si nadie quedo sin ella (personal dado de alta
-- desde Empleados en el paso 3). Si los hay, se queda opcional y se avisa.
do $$
begin
  if exists (select 1 from public.empleados where password_hash is null) then
    raise notice 'Hay empleados sin password_hash: la columna se queda opcional';
  else
    alter table public.empleados alter column password_hash set not null;
  end if;
end $$;

commit;

-- Verificar
select 'tabla' as tipo, c.relname as nombre
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('permisos', 'rol_permisos', 'usuarios', 'usuario_permisos')
union all
select 'funcion', p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('cancelar_pedido', 'admin_guardar_rol', 'admin_listar_roles',
                     'admin_guardar_usuario', 'admin_empleados_sin_usuario',
                     'admin_listar_usuarios', 'revisar_quien_administra',
                     'sesion_con_permiso', 'permisos_de_empleado');
