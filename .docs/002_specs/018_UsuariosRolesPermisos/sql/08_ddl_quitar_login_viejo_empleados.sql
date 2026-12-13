-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 8
-- Proposito: quitar lo viejo del login: la contrasena y el rol de `empleados`, `login_empleado`,
--            `cancelar_orden` y la version de 9 argumentos de `admin_guardar_empleado`. Desde
--            el plan 018 se entra por `usuarios` (iniciar_sesion) y nada de esto se usa.
--            Tambien cubre el script 05 que tenia pendiente el plan 017 (quitarle `login_empleado`
--            a anon): aqui la funcion se borra.
-- Requiere:  01 a 07 corridos, y la app en `?v=2026-12-12u` o posterior en todas las
--            computadoras (una pestana vieja abierta que use `cancelar_orden` fallaria).
-- Rollback:  irreversible: respaldo previo. Las contrasenas y roles vigentes ya viven en
--            `usuarios` (script 03), asi que lo que se pierde son copias viejas; aun asi, antes
--            de correrlo, haz un respaldo desde el panel de Supabase (Database > Backups) o
--            guarda el resultado de:
--              select id, numero_empleado, rol_sistema_id, password_hash from public.empleados;
--            Para volver: re-crear las dos columnas nulas y re-correr 017/sql/04 (version de
--            9 argumentos) y 016/sql/06 (cancelar_orden); las contrasenas solo con el respaldo.
-- Verificar: la consulta del final no devuelve filas.
--
-- Revisado antes de escribirlo (solo lectura, 2026-12-12): ninguna vista ni politica usa esas
-- columnas; de las funciones, solo las que se borran aqui. `admin_guardar_empleado` de 7
-- argumentos las nombra solo para quitarlas del JSON de la bitacora (`to_jsonb(e) -
-- 'password_hash'`), que no falla si la columna ya no existe. `iniciar_sesion` y
-- `cancelar_pedido` leen `usuarios.password_hash`, no el de empleados.

begin;

-- Si algo no cuadra, se detiene sin tocar nada.
do $$
begin
  -- Toda contrasena vieja debe tener ya su usuario (script 03).
  if exists (
    select 1 from public.empleados e
     where e.password_hash is not null
       and not exists (select 1 from public.usuarios u where u.empleado_id = e.id)
  ) then
    raise exception 'Hay empleados con contrasena en empleados y sin usuario: revisa el script 03 antes de seguir';
  end if;

  -- Que siga habiendo quien entre a administrar despues del cambio.
  if not exists (
    select 1 from public.usuarios u
     where public.permisos_de_empleado(u.empleado_id) @> array['usuarios', 'roles']
  ) then
    raise exception 'No hay ningun usuario activo con Usuarios y Roles: no se quita el login viejo';
  end if;
end;
$$;

drop function if exists public.login_empleado(text, text);
drop function if exists public.cancelar_orden(uuid, uuid, text, text, text, text);
drop function if exists public.admin_guardar_empleado(uuid, uuid, text, text, text, text, numeric, boolean, text);

alter table public.empleados drop constraint if exists empleados_rol_sistema_id_fkey;
alter table public.empleados drop column if exists rol_sistema_id;
alter table public.empleados drop column if exists password_hash;

commit;

-- Verificar: sin filas
select 'columna' as que, column_name::text as nombre
  from information_schema.columns
 where table_schema = 'public' and table_name = 'empleados'
   and column_name in ('password_hash', 'rol_sistema_id')
union all
select 'funcion', p.oid::regprocedure::text
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and (p.proname in ('login_empleado', 'cancelar_orden')
        or (p.proname = 'admin_guardar_empleado' and p.pronargs = 9));
