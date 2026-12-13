-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      020_ClavesComanda    Paso: 2
-- Proposito: clave corta de cada guiso, tortilla o extra, para la comanda de cocina.
-- Requiere:  nada (plan 013 ya corrido).
-- Rollback:  99_rollback_claves.sql
-- Verificar: la consulta del final devuelve la columna, el check, el indice y anon_lee = true.
-- Idempotente: se puede correr dos veces.

alter table public.modificadores
  add column if not exists clave text;

-- Mayusculas y numeros, 1 a 4. Nula = sin clave: la comanda usa el nombre completo.
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'modificadores_clave_formato'
                    and conrelid = 'public.modificadores'::regclass) then
    alter table public.modificadores
      add constraint modificadores_clave_formato check (clave ~ '^[A-Z0-9]{1,4}$');
  end if;
end $$;

-- Dos guisos no pueden compartir clave; si una tortilla y un guiso la comparten no se confunden.
create unique index if not exists modificadores_grupo_clave_uk
  on public.modificadores (grupo, clave)
  where clave is not null;

comment on column public.modificadores.clave is
  'Clave corta para la comanda de cocina (plan 020). Nula: sale el nombre completo.';

-- Verificar
select c.column_name, c.is_nullable,
       (select pg_get_constraintdef(oid) from pg_constraint
         where conname = 'modificadores_clave_formato') as check_formato,
       (select indexdef from pg_indexes where indexname = 'modificadores_grupo_clave_uk') as indice,
       has_column_privilege('anon', 'public.modificadores', 'clave', 'select') as anon_lee
  from information_schema.columns c
 where c.table_schema = 'public' and c.table_name = 'modificadores' and c.column_name = 'clave';
