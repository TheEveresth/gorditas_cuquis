-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      017_CatalogosAdmin    Paso: rollback
-- Proposito: deshacer 04, 03, 02 y 01, en ese orden.
-- Requiere:  que el login de la app vuelva a usar login_empleado ANTES de correrlo (si ya se
--            corrio 05, devolverle antes el EXECUTE a anon).
-- Rollback:  irreversible: borra las sesiones y la BITACORA de cambios de catalogo. Respaldo
--            previo de bitacora_catalogos si se quiere conservar quien cambio que.
-- Verificar: la consulta del final no devuelve filas.
-- Los productos, categorias, mesas, guisos y empleados dados de alta o cambiados desde la app
-- NO se tocan: se quedan como esten.

-- 04
drop function if exists public.admin_guardar_empleado(uuid, uuid, text, text, text, text, numeric, boolean, text);
drop function if exists public.admin_listar_empleados(uuid);

-- 03
drop function if exists public.admin_guardar_mesa(uuid, uuid, integer, text, boolean);
drop function if exists public.admin_quitar_pareja(uuid, uuid, uuid);
drop function if exists public.admin_agregar_pareja(uuid, uuid, uuid, text);
drop function if exists public.admin_guardar_precio_combinada(uuid, text, numeric);
drop function if exists public.admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean);
drop function if exists public.admin_guardar_categoria(uuid, uuid, text, uuid, boolean);
drop function if exists public.admin_guardar_producto(uuid, uuid, text, uuid, numeric, numeric, boolean);

-- 02
drop function if exists public.nombres_empleados();
drop function if exists public.admin_de_sesion(uuid);
drop function if exists public.cerrar_sesion(uuid);
drop function if exists public.iniciar_sesion(text, text);

-- 01
drop table if exists public.bitacora_catalogos;
drop table if exists public.sesiones_empleado;

-- Verificar
select 'tabla' as tipo, c.relname as nombre
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('sesiones_empleado', 'bitacora_catalogos')
union all
select 'funcion', p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and (p.proname like 'admin\_%' or p.proname in ('iniciar_sesion', 'cerrar_sesion', 'nombres_empleados'));
