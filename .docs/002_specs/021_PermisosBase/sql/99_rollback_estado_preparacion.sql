-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback del 5
-- Proposito: quitar la funcion que crea 04_fn_estado_preparacion.sql.
-- Requiere:  04_fn_estado_preparacion.sql; y antes, regresar datos.js a la version que hace el
--            UPDATE directo a ordenes.estado_preparacion.
-- Rollback:  este es el rollback
-- Verificar: la consulta del final sale vacia.

drop function if exists public.cambiar_estado_preparacion_sesion(uuid, uuid, text);

notify pgrst, 'reload schema';

select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'cambiar_estado_preparacion_sesion';
