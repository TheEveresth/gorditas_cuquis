-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback
-- Proposito: devolver lo que quito 01_rls_quitar_privilegios_de_mas.sql.
-- Requiere:  01_rls_quitar_privilegios_de_mas.sql
-- Rollback:  este es el rollback
-- Verificar: las tablas vuelven a mostrar Dxtm para anon y authenticated.

grant truncate, trigger, references, maintain on all tables in schema public to anon, authenticated;
grant update on all sequences in schema public to anon, authenticated;

alter default privileges for role postgres in schema public
  grant truncate, trigger, references, maintain on tables to anon, authenticated;
alter default privileges for role postgres in schema public
  grant update on sequences to anon, authenticated;

select c.relname, array_to_string(c.relacl, ' | ') as permisos
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'S') order by 1;
