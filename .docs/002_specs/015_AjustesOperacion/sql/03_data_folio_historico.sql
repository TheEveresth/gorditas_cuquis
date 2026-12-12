-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion  Paso: 5
-- Proposito: numerar las ordenes existentes 1, 2, 3... en orden de alta.
-- Requiere:  02_ddl_subcategorias_y_folio.sql
-- Rollback:  99_rollback_ajustes_operacion.sql (quita la columna completa)
-- Verificar: la consulta del final: sin_folio = 0 y minimo = 1, maximo = total.

-- Antes: cuantas ordenes se van a numerar (eran 49 el 2026-12-12).
select count(*) as por_numerar from public.ordenes where folio is null;

-- Solo toca las que no tienen folio: correrlo dos veces no renumera nada.
update public.ordenes o
   set folio = n.numero
  from (
    select id,
           (select coalesce(max(folio), 0) from public.ordenes)
             + row_number() over (order by created_at, id) as numero
    from public.ordenes
    where folio is null
  ) n
 where o.id = n.id;

select count(*) filter (where folio is null) as sin_folio,
       min(folio) as minimo, max(folio) as maximo, count(*) as total
from public.ordenes;
