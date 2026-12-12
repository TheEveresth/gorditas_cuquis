-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      013_PrecioGordita     Paso: 3
-- Proposito: sembrar los tres grupos de modificadores, las dos tortillas y el pico de gallo.
-- Requiere:  01_ddl_modificadores.sql, 02_rls_modificadores.sql
-- Rollback:  99_rollback_modificadores.sql (se lleva tambien estas filas)
-- Verificar: la consulta del final; 3 grupos, 2 tortillas y 1 extra.

-- Esto es lo que no depende del catalogo de productos: sale de
-- .docs/001_arquitectura/reglas-negocio.md. Los guisos y sus parejas sin comision van en
-- 04_seed_catalogo.sql.
--
-- Los numeros salen del paso 1, confirmado con el dueno el 2026-11-22:
--   * tortilla: exactamente una, y su delta suma siempre -> precio_combinada 0;
--   * guiso: de uno a TRES. Con dos o mas es combinada y cobra +$2 UNA vez, en lugar
--     de las comisiones de cada guiso -> precio_combinada 2.
--   * extra: opcional y sin tope; su delta suma siempre -> precio_combinada 0. Sale de la
--     hoja MODIFICADORES del Excel; el usuario pidio sembrarlo el 2026-12-11.

insert into public.modificador_grupos (clave, nombre, minimo, maximo, precio_combinada, orden) values
  ('tortilla', 'Tortilla', 1, 1, 0, 1),
  ('guiso',    'Guiso',    1, 3, 2, 2),
  ('extra',    'Extra',    0, null, 0, 3)
on conflict (clave) do nothing;

-- maiz no suma nada: es la base de los $14. Se da de alta igual para que la eleccion sea
-- explicita y el ticket diga de que era la gordita.
insert into public.modificadores (grupo, nombre, precio_delta, activo) values
  ('tortilla', 'Maíz',   0, true),
  ('tortilla', 'Harina', 1, true),
  ('extra',    'Pico de gallo', 2, true)
on conflict (grupo, nombre) do nothing;

-- Verificacion (solo lectura)
select clave, nombre, minimo, maximo, precio_combinada
from public.modificador_grupos order by orden;

select grupo, nombre, precio_delta, activo
from public.modificadores
order by grupo, nombre;
