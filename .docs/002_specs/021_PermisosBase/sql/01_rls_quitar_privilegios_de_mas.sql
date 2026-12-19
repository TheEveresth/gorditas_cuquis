-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 1
-- Proposito: quitar a anon y authenticated TRUNCATE, TRIGGER, REFERENCES y MAINTAIN en las
--            tablas de public, y UPDATE en sus secuencias; tambien para las tablas nuevas.
-- Requiere:  ninguno
-- Rollback:  99_rollback_privilegios_de_mas.sql
-- Verificar: las consultas del final.

-- Correr como postgres (el editor SQL de Supabase ya lo hace): es el dueno de las tablas.
-- No toca SELECT, INSERT, UPDATE ni DELETE de las tablas, que son los que usa el POS.
-- Las RPC son security definer de postgres: no dependen de estos privilegios de anon.
-- ordenes.folio es identity: insertar una orden no necesita permiso sobre la secuencia.

revoke truncate, trigger, references, maintain on all tables in schema public from anon, authenticated;
revoke update on all sequences in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, trigger, references, maintain on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke update on sequences from anon, authenticated;

-- Verificacion 1 (solo lectura): debe salir vacia.
select c.relname, array_to_string(c.relacl, ' | ') as permisos
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'S')
  and exists (
    select 1 from aclexplode(c.relacl) a
    where a.grantee in ('anon'::regrole, 'authenticated'::regrole)
      and (a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES', 'MAINTAIN')
           or (c.relkind = 'S' and a.privilege_type = 'UPDATE'))
  );

-- Verificacion 2: los privilegios por defecto de postgres ya no mencionan a anon ni authenticated.
select d.defaclobjtype, array_to_string(d.defaclacl, ' | ') as permisos
from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
where n.nspname = 'public' and d.defaclrole = 'postgres'::regrole;
