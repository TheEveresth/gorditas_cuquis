-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion  Paso: 5
-- Proposito: columna categorias.padre_id (subcategorias) y columna ordenes.folio (numero de orden).
-- Requiere:  ninguno
-- Rollback:  99_rollback_ajustes_operacion.sql
-- Verificar: la consulta del final muestra las dos columnas, nulas por ahora.

-- Los id siguen siendo uuid: los usan las llaves foraneas, la app y los registros de
-- comandas impresas. El numero que ve la gente es `folio`, aparte.

-- Subcategoria: una categoria con padre. Nulo = categoria principal (todas las de hoy).
alter table public.categorias
  add column if not exists padre_id uuid references public.categorias (id);

-- Folio: nace nulo; 03 lo rellena por fecha y 04 lo vuelve consecutivo automatico.
alter table public.ordenes
  add column if not exists folio bigint;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'categorias' and column_name = 'padre_id')
    or (table_name = 'ordenes' and column_name = 'folio'));
