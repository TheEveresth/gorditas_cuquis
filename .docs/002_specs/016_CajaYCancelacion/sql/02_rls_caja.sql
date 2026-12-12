-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      016_CajaYCancelacion  Paso: 1
-- Proposito: que el navegador lea las tablas de caja y no pueda escribirlas directo.
-- Requiere:  01
-- Rollback:  99_rollback_caja_y_cancelacion.sql
-- Verificar: la consulta del final muestra solo SELECT para anon en las dos tablas.

-- Se escriben solo por RPC (03, 04): abrir, mover y cerrar caja validan reglas que un
-- INSERT o UPDATE directo se saltaria. Una politica no sirve sin su GRANT, y al reves.
alter table public.cortes_caja enable row level security;
alter table public.movimientos_caja enable row level security;

revoke all on public.cortes_caja from anon, authenticated;
revoke all on public.movimientos_caja from anon, authenticated;

grant select on public.cortes_caja to anon;
grant select on public.movimientos_caja to anon;

drop policy if exists "select cortes caja" on public.cortes_caja;
create policy "select cortes caja" on public.cortes_caja
  for select to anon using (true);

drop policy if exists "select movimientos caja" on public.movimientos_caja;
create policy "select movimientos caja" on public.movimientos_caja
  for select to anon using (true);

select table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon'
  and table_name in ('cortes_caja', 'movimientos_caja')
order by table_name;
