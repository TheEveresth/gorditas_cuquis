-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback del 3
-- Proposito: quitar las funciones que crea 02_fn_caja_con_token.sql.
-- Requiere:  02_fn_caja_con_token.sql; y antes, regresar datos.js a la version que llama
--            abrir_caja, registrar_movimiento_caja y cerrar_caja con p_empleado_id.
-- Rollback:  este es el rollback
-- Verificar: la consulta del final sale vacia.

drop function if exists public.abrir_caja_sesion(uuid, numeric);
drop function if exists public.registrar_movimiento_caja_sesion(uuid, text, numeric, text);
drop function if exists public.cerrar_caja_sesion(uuid, numeric, text);

notify pgrst, 'reload schema';

select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like '%_sesion' and p.proname like '%caja%';
