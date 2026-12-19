-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: 7
-- Proposito: retirar lo viejo. anon deja de escribir directo en ordenes, orden_paquetes,
--            orden_items y orden_item_modificadores (solo lee), y ya no puede llamar a las
--            funciones que reciben el empleado del navegador o no piden sesion.
-- Requiere:  05_fn_captura_con_token.sql, y la app desplegada con las rutas ?v=2026-12-18d o
--            posteriores en TODOS los equipos: un navegador con el codigo anterior deja de poder
--            capturar, cobrar y abrir o cerrar la caja.
-- Rollback:  99_rollback_retirar_escritura_directa.sql
-- Verificar: las consultas del final.

-- 1. Politicas de escritura de las tablas de ordenes. Se quedan las de SELECT.
drop policy if exists "insert ordenes"                  on public.ordenes;
drop policy if exists "update ordenes"                  on public.ordenes;
drop policy if exists "insert orden paquetes"           on public.orden_paquetes;
drop policy if exists "update orden paquetes"           on public.orden_paquetes;
drop policy if exists "delete orden paquetes"           on public.orden_paquetes;
drop policy if exists "insert orden items"              on public.orden_items;
drop policy if exists "update orden items"              on public.orden_items;
drop policy if exists "delete orden items"              on public.orden_items;
drop policy if exists "insert orden item modificadores" on public.orden_item_modificadores;
drop policy if exists "update orden item modificadores" on public.orden_item_modificadores;
drop policy if exists "delete orden item modificadores" on public.orden_item_modificadores;

-- 2. Y sus GRANT: sin politica ya no podria escribir, pero el permiso tampoco debe quedar.
revoke insert, update, delete on public.ordenes                  from anon, authenticated;
revoke insert, update, delete on public.orden_paquetes           from anon, authenticated;
revoke insert, update, delete on public.orden_items              from anon, authenticated;
revoke insert, update, delete on public.orden_item_modificadores from anon, authenticated;

-- 3. El folio lo toma crear_orden_sesion (corre como postgres): anon ya no usa la secuencia.
revoke usage on sequence public.ordenes_folio_seq from anon, authenticated;

-- 4. Funciones viejas. Las *_sesion las llaman por dentro (corren como postgres), asi que siguen
--    funcionando; solo deja de poder llamarlas el navegador.
revoke execute on function public.abrir_caja(uuid, numeric)                          from public, anon, authenticated;
revoke execute on function public.registrar_movimiento_caja(uuid, text, numeric, text) from public, anon, authenticated;
revoke execute on function public.cerrar_caja(uuid, numeric, text)                   from public, anon, authenticated;
revoke execute on function public.cobrar_items_pagos(uuid, uuid[], jsonb, uuid)      from public, anon, authenticated;
revoke execute on function public.cerrar_orden_pagada(uuid)                          from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Verificacion 1 (solo lectura): sale vacia. Ningun permiso de escritura de anon o
-- authenticated en tablas de public.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'
order by 1, 2, 3;

-- Verificacion 2 (solo lectura): sale vacia. Ninguna politica que no sea de SELECT.
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and cmd <> 'SELECT'
order by 1, 2;

-- Verificacion 3 (solo lectura): ordenes_folio_seq sin anon; las cinco funciones viejas solo con
-- postgres=X.
select c.relname as objeto, array_to_string(c.relacl, ' | ') as permisos
from pg_class c where c.oid = 'public.ordenes_folio_seq'::regclass
union all
select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', array_to_string(p.proacl, ' | ')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('abrir_caja', 'registrar_movimiento_caja', 'cerrar_caja',
                    'cobrar_items_pagos', 'cerrar_orden_pagada');
