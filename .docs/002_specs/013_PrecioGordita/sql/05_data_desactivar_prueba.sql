-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      013_PrecioGordita     Paso: 4
-- Proposito: desactivar los 3 productos de prueba para que no salgan en la captura.
-- Requiere:  04_seed_catalogo.sql (para que quede un catalogo que capturar)
-- Rollback:  99_rollback_catalogo.sql (los vuelve a activar)
-- Verificar: la consulta del final; los 3 con activo = false.

-- No se borran: al 2026-12-11 tienen 36, 34 y 36 renglones de ordenes de prueba que los
-- referencian. Se marcan inactivos y el historico sigue diciendo que se vendio.
-- Se apuntan por id, no por nombre, para no tocar otra cosa que se llame parecido.

-- Antes (solo lectura): debe dar 3 filas, las tres con activo = true. Si da otra cosa,
-- DETENERSE y revisar.
select id, nombre, precio_venta, activo
from public.productos
where id in ('06d768dd-4693-41c5-b00c-ba44ce1c6bbc',  -- Gordita de chicharron
             '42304f2e-456b-422d-8b88-96f3f7da9f64',  -- Gordita de Huevo Verde
             'c23f86be-6eba-4b0e-813f-ef530e8a1702'); -- Coca-Cola 600 ml

update public.productos
set activo = false
where id in ('06d768dd-4693-41c5-b00c-ba44ce1c6bbc',
             '42304f2e-456b-422d-8b88-96f3f7da9f64',
             'c23f86be-6eba-4b0e-813f-ef530e8a1702')
  and activo;

-- Verificacion (solo lectura): los 3 en false
select nombre, activo
from public.productos
where id in ('06d768dd-4693-41c5-b00c-ba44ce1c6bbc',
             '42304f2e-456b-422d-8b88-96f3f7da9f64',
             'c23f86be-6eba-4b0e-813f-ef530e8a1702');
