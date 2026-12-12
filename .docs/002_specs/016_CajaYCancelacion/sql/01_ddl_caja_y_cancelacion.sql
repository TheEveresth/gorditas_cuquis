-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 1
-- Proposito: tablas de caja (cortes y movimientos), datos del pago en efectivo y de la
--            cancelacion de un pedido.
-- Requiere:  ninguno
-- Rollback:  99_rollback_caja_y_cancelacion.sql
-- Verificar: la consulta del final lista las 2 tablas y las 8 columnas nuevas.

-- Todo es aditivo: tablas nuevas y columnas nulas. Ninguna fila existente cambia.

-- Un corte = una caja abierta y luego cerrada. Los importes del cierre los calcula
-- cerrar_caja (03); se guardan para que el corte no cambie si despues se corrige algo.
create table if not exists public.cortes_caja (
  id                uuid primary key default gen_random_uuid(),
  folio             bigint generated always as identity unique,
  estado            text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  abierto_por       uuid not null references public.empleados (id),
  abierto_at        timestamptz not null default now(),
  fondo_inicial     numeric(10, 2) not null check (fondo_inicial >= 0),
  cerrado_por       uuid references public.empleados (id),
  cerrado_at        timestamptz,
  ventas_efectivo   numeric(10, 2),
  ventas_tarjeta    numeric(10, 2),
  entradas          numeric(10, 2),
  retiros           numeric(10, 2),
  efectivo_esperado numeric(10, 2),
  efectivo_contado  numeric(10, 2) check (efectivo_contado >= 0),
  diferencia        numeric(10, 2),
  notas             text
);

-- Solo una caja abierta a la vez.
create unique index if not exists cortes_caja_un_abierto
  on public.cortes_caja ((estado)) where estado = 'abierto';

-- Efectivo que entra o sale de la caja sin ser venta (cambio que se trae, pago a un proveedor).
create table if not exists public.movimientos_caja (
  id             uuid primary key default gen_random_uuid(),
  corte_id       uuid not null references public.cortes_caja (id),
  tipo           text not null check (tipo in ('entrada', 'retiro')),
  monto          numeric(10, 2) not null check (monto > 0),
  motivo         text not null check (length(trim(motivo)) > 0),
  registrado_por uuid not null references public.empleados (id),
  created_at     timestamptz not null default now()
);

create index if not exists movimientos_caja_corte on public.movimientos_caja (corte_id);

-- Cada pago queda en el corte de la caja abierta. Lo recibido y el cambio, solo en efectivo
-- (cierra la deuda 008). Los pagos anteriores quedan con las tres en null.
alter table public.pagos_venta add column if not exists corte_id uuid references public.cortes_caja (id);
alter table public.pagos_venta add column if not exists efectivo_recibido numeric(10, 2);
alter table public.pagos_venta add column if not exists cambio numeric(10, 2);

create index if not exists pagos_venta_corte on public.pagos_venta (corte_id);

-- Cancelacion: quien la pidio, que admin la autorizo, cuando y por que.
alter table public.ordenes add column if not exists cancelada_at timestamptz;
alter table public.ordenes add column if not exists cancelada_por uuid references public.empleados (id);
alter table public.ordenes add column if not exists cancelacion_autorizo uuid references public.empleados (id);
alter table public.ordenes add column if not exists motivo_cancelacion text;
alter table public.ordenes add column if not exists detalle_cancelacion text;

alter table public.ordenes drop constraint if exists ordenes_motivo_cancelacion_check;
alter table public.ordenes add constraint ordenes_motivo_cancelacion_check
  check (motivo_cancelacion is null
         or motivo_cancelacion in ('cliente_se_fue', 'error_captura', 'duplicado', 'otro'));

select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and (table_name in ('cortes_caja', 'movimientos_caja') and column_name = 'id'
    or table_name = 'pagos_venta' and column_name in ('corte_id', 'efectivo_recibido', 'cambio')
    or table_name = 'ordenes' and column_name in ('cancelada_at', 'cancelada_por',
         'cancelacion_autorizo', 'motivo_cancelacion', 'detalle_cancelacion'))
order by table_name, column_name;
