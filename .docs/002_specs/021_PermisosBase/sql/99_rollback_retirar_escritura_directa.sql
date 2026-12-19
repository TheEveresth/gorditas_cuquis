-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback del 7
-- Proposito: devolver a anon la escritura directa en las tablas de ordenes y las funciones
--            viejas, como estaban antes de 06_rls_retirar_escritura_directa.sql. Solo si un
--            equipo con el codigo anterior a ?v=2026-12-18d no se puede actualizar a tiempo.
-- Requiere:  06_rls_retirar_escritura_directa.sql
-- Rollback:  este es el rollback
-- Verificar: la consulta del final da 11 politicas de escritura.

grant insert, update         on public.ordenes                  to anon;
grant insert, update, delete on public.orden_paquetes           to anon;
grant insert, update, delete on public.orden_items              to anon;
grant insert, update, delete on public.orden_item_modificadores to anon;
grant usage on sequence public.ordenes_folio_seq to anon;

drop policy if exists "insert ordenes" on public.ordenes;
create policy "insert ordenes" on public.ordenes for insert to anon with check (true);
drop policy if exists "update ordenes" on public.ordenes;
create policy "update ordenes" on public.ordenes for update to anon using (true) with check (true);

drop policy if exists "insert orden paquetes" on public.orden_paquetes;
create policy "insert orden paquetes" on public.orden_paquetes for insert to anon with check (true);
drop policy if exists "update orden paquetes" on public.orden_paquetes;
create policy "update orden paquetes" on public.orden_paquetes for update to anon using (true) with check (true);
drop policy if exists "delete orden paquetes" on public.orden_paquetes;
create policy "delete orden paquetes" on public.orden_paquetes for delete to anon using (true);

drop policy if exists "insert orden items" on public.orden_items;
create policy "insert orden items" on public.orden_items for insert to anon with check (true);
drop policy if exists "update orden items" on public.orden_items;
create policy "update orden items" on public.orden_items for update to anon using (true) with check (true);
drop policy if exists "delete orden items" on public.orden_items;
create policy "delete orden items" on public.orden_items for delete to anon using (true);

drop policy if exists "insert orden item modificadores" on public.orden_item_modificadores;
create policy "insert orden item modificadores" on public.orden_item_modificadores for insert to anon with check (true);
drop policy if exists "update orden item modificadores" on public.orden_item_modificadores;
create policy "update orden item modificadores" on public.orden_item_modificadores for update to anon using (true) with check (true);
drop policy if exists "delete orden item modificadores" on public.orden_item_modificadores;
create policy "delete orden item modificadores" on public.orden_item_modificadores for delete to anon using (true);

grant execute on function public.abrir_caja(uuid, numeric)                            to anon;
grant execute on function public.registrar_movimiento_caja(uuid, text, numeric, text) to anon;
grant execute on function public.cerrar_caja(uuid, numeric, text)                     to anon;
grant execute on function public.cobrar_items_pagos(uuid, uuid[], jsonb, uuid)        to anon;
grant execute on function public.cerrar_orden_pagada(uuid)                            to anon;

notify pgrst, 'reload schema';

select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and cmd <> 'SELECT'
order by 1, 2;
