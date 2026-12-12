-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion
-- Proposito: deshacer 06, 05, 04-02 y 01, en ese orden.
-- Requiere:  que ninguna orden este en 'servido' (se pasan a 'pendiente' abajo).
-- Rollback:  no aplica. OJO: quitar `folio` borra los numeros de orden; si ya se imprimieron
--            comandas o tickets con folio, esos numeros dejan de existir en la base.
-- Verificar: la consulta del final no devuelve filas.

-- 06
drop function if exists public.cerrar_orden_pagada(uuid);

-- 05: regresar las bebidas a Bebidas y borrar las subcategorias.
update public.productos p
   set categoria_id = c.padre_id
  from public.categorias c
 where p.categoria_id = c.id and c.padre_id is not null;
delete from public.categorias where padre_id is not null;

-- 04, 03 y 02
alter table public.ordenes drop column if exists folio;
alter table public.categorias drop column if exists padre_id;

-- 01
update public.ordenes set estado_preparacion = 'pendiente' where estado_preparacion = 'servido';
alter table public.ordenes drop constraint if exists ordenes_estado_preparacion_check;
alter table public.ordenes add constraint ordenes_estado_preparacion_check
  check (estado_preparacion = any (array['pendiente', 'en_produccion', 'listo', 'entregado']));

select column_name from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'categorias' and column_name = 'padre_id')
    or (table_name = 'ordenes' and column_name = 'folio'));
