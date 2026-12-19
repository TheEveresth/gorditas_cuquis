-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback del 6
-- Proposito: quitar las funciones que crea 05_fn_captura_con_token.sql.
-- Requiere:  05_fn_captura_con_token.sql; y antes, regresar datos.js, tomar-orden.js y pos.js a la
--            version que escribe directo en ordenes y orden_*. No correr despues del paso 7: sin
--            estas funciones y sin escritura directa no se podria capturar.
-- Rollback:  este es el rollback
-- Verificar: la consulta del final sale vacia.

drop function if exists public.editar_orden_sesion(uuid, uuid, jsonb);
drop function if exists public.crear_orden_sesion(uuid, jsonb, jsonb);
drop function if exists public.recalcular_totales_orden(uuid);
drop function if exists public.agregar_paquetes(uuid, jsonb);
drop function if exists public.insertar_renglon(uuid, uuid, jsonb);
drop function if exists public.precio_renglon(uuid, jsonb);

notify pgrst, 'reload schema';

select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('precio_renglon', 'insertar_renglon', 'agregar_paquetes',
                    'recalcular_totales_orden', 'crear_orden_sesion', 'editar_orden_sesion');
