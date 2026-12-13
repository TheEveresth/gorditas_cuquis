-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1
-- Proposito: crear un usuario por cada empleado que hoy entra al sistema, con su misma
--            contrasena (se copia el hash) y su mismo rol.
-- Requiere:  01
-- Rollback:  99_rollback_usuarios_roles_permisos.sql (borra la tabla usuarios)
-- Verificar: la consulta del final lista un usuario por empleado con contrasena (hoy: 1, el
--            duenio, rol admin).
-- No cambia empleados: password_hash y rol_sistema_id se quitan hasta el script 08.

-- Antes: cuantos se van a crear. Hoy se espera 1. Si da otro numero, revisar antes de seguir.
select count(*) as usuarios_a_crear
  from public.empleados e
 where e.password_hash is not null
   and e.rol_sistema_id is not null
   and not exists (select 1 from public.usuarios u where u.empleado_id = e.id);

insert into public.usuarios (empleado_id, password_hash, rol_id, activo)
select e.id, e.password_hash, e.rol_sistema_id, e.activo
  from public.empleados e
 where e.password_hash is not null
   and e.rol_sistema_id is not null
on conflict (empleado_id) do nothing;

-- Verificar
select e.numero_empleado, e.nombre, r.nombre as rol, u.activo
  from public.usuarios u
  join public.empleados e on e.id = u.empleado_id
  join public.roles_sistema r on r.id = u.rol_id
 order by e.numero_empleado;
