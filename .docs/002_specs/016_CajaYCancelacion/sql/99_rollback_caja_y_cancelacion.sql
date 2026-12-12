-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion
-- Proposito: deshacer 06, 05, 04, 03, 02 y 01, en ese orden. Si solo se quiere deshacer 06,
--            correr solo su seccion.
-- Requiere:  respaldo previo si ya hay cortes o cancelaciones reales.
-- Rollback:  irreversible. Borra los cortes, los movimientos de caja, lo recibido y el cambio
--            de cada pago, y el motivo de las cancelaciones. Las ordenes canceladas siguen
--            'cancelada', sin su motivo.
-- Verificar: la consulta del final no devuelve filas.

-- 06: regresar el cobro viejo y el INSERT directo en pagos_venta. Los acentos de los
-- mensajes no se deshacen (las funciones se borran abajo).
grant execute on function public.cobrar_items(uuid, uuid[], text, uuid) to anon;
grant insert on public.pagos_venta to anon;
drop policy if exists "insert pagos" on public.pagos_venta;
create policy "insert pagos" on public.pagos_venta for insert to anon with check (true);

-- 05, 04, 03
drop function if exists public.cancelar_orden(uuid, uuid, text, text, text, text);
drop function if exists public.cobrar_items_pagos(uuid, uuid[], jsonb, uuid);
drop function if exists public.cerrar_caja(uuid, numeric, text);
drop function if exists public.registrar_movimiento_caja(uuid, text, numeric, text);
drop function if exists public.abrir_caja(uuid, numeric);

-- 01 (las politicas de 02 se van con las tablas)
alter table public.ordenes drop constraint if exists ordenes_motivo_cancelacion_check;
alter table public.ordenes drop column if exists detalle_cancelacion;
alter table public.ordenes drop column if exists motivo_cancelacion;
alter table public.ordenes drop column if exists cancelacion_autorizo;
alter table public.ordenes drop column if exists cancelada_por;
alter table public.ordenes drop column if exists cancelada_at;

drop index if exists public.pagos_venta_corte;
alter table public.pagos_venta drop column if exists cambio;
alter table public.pagos_venta drop column if exists efectivo_recibido;
alter table public.pagos_venta drop column if exists corte_id;

drop table if exists public.movimientos_caja;
drop table if exists public.cortes_caja;

select table_name from information_schema.tables
where table_schema = 'public' and table_name in ('cortes_caja', 'movimientos_caja')
union all
select routine_name from information_schema.routines
where routine_schema = 'public'
  and routine_name in ('abrir_caja', 'registrar_movimiento_caja', 'cerrar_caja',
                       'cobrar_items_pagos', 'cancelar_orden');
