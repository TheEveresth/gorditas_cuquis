-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion  Paso: 5
-- Proposito: admitir el estado 'servido' ("Comiendo") en ordenes.estado_preparacion.
-- Requiere:  ninguno
-- Rollback:  99_rollback_ajustes_operacion.sql
-- Verificar: la consulta del final muestra los cinco estados en el check.

-- Solo agrega un valor permitido: ninguna fila cambia. Mesa: pendiente -> servido -> listo
-- -> entregado (al cobrar). Para llevar no usa 'servido'.
alter table public.ordenes drop constraint if exists ordenes_estado_preparacion_check;
alter table public.ordenes add constraint ordenes_estado_preparacion_check
  check (estado_preparacion = any (array['pendiente', 'en_produccion', 'servido', 'listo', 'entregado']));

select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.ordenes'::regclass and conname = 'ordenes_estado_preparacion_check';
