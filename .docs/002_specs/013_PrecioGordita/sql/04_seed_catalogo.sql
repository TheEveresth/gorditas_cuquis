-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      013_PrecioGordita     Paso: 4
-- Proposito: cargar el catalogo real: categorias, 41 productos de precio plano, la gordita,
--            los 16 guisos y las 6 parejas sin comision.
-- Requiere:  01_ddl_modificadores.sql, 02_rls_modificadores.sql, 03_seed_grupos_y_tortilla.sql
-- Rollback:  99_rollback_catalogo.sql
-- Verificar: las consultas del final; 42 productos nuevos, 16 guisos, 6 excepciones.

-- Fuente: SistemaCuquis_Fase1.xlsm, hojas CATALOGO, GUISOS y EXCEPCIONES, leidas el
-- 2026-12-11. Las claves del Excel (BEB-01, PV...) no tienen columna en la base y no se
-- cargan; tampoco "Pasa a cocina", que en el Excel es "No" en todos los productos planos.
--
-- precio_empleado = precio_venta - 2, la regla del descuento al personal. Por eso las
-- galletas de $2 quedan en $0. Ninguna pantalla lo usa todavia.
--
-- Idempotente: `productos` no tiene unique en `nombre`, asi que cada insert lleva su
-- `where not exists`. Correrlo dos veces no duplica nada.
-- Los 3 productos de prueba NO se tocan aqui: eso es 05_data_desactivar_prueba.sql.

-- --- 1. Categorias ---------------------------------------------------------------------
-- Ya existen Gorditas, Bebidas, Extras y Otros. Del Excel: Bebida -> Bebidas,
-- Servicio -> Extras. Faltan Postres y Conservas. "Otros" se queda como esta.
insert into public.categorias (nombre, activa) values
  ('Postres',   true),
  ('Conservas', true)
on conflict (nombre) do nothing;

-- --- 2. Productos de precio plano (41) ------------------------------------------------
insert into public.productos (categoria_id, nombre, precio_venta, precio_empleado, activo)
select c.id, v.nombre, v.precio, v.precio - 2, true
from (values
  -- Bebidas (23)
  ('Bebidas',   'Refresco 600ml',          20),
  ('Bebidas',   'Refresco 400ml',          17),
  ('Bebidas',   'Refresco 400ml Sabor',    17),
  ('Bebidas',   'Refresco chico vidrio',   15),
  ('Bebidas',   'Refresco 355ml',          15),
  ('Bebidas',   'Refresco 500ml',          17),
  ('Bebidas',   'Refresco 600ml light',    20),
  ('Bebidas',   'Refresco lata',           20),
  ('Bebidas',   'Jugo lata',               20),
  ('Bebidas',   'Jugo Pulpy',              20),
  ('Bebidas',   'Jugo vidrio',             20),
  ('Bebidas',   'Jugo Frut',               17),
  ('Bebidas',   'Jugo Frutsi',              7),
  ('Bebidas',   'Jugo caja',               10),
  ('Bebidas',   'Powerade',                22),
  ('Bebidas',   'Fuzetea',                 22),
  ('Bebidas',   'Agua mineral',            20),
  ('Bebidas',   'Agua natural',            12),
  ('Bebidas',   'Agua Jamaica',            12),
  ('Bebidas',   'Agua Limón',              12),
  ('Bebidas',   'Yakult',                  10),
  ('Bebidas',   'Café',                    17),
  ('Bebidas',   'Té',                      17),
  -- Postres (9)
  ('Postres',   'Dona',                    10),
  ('Postres',   'Churro',                  10),
  ('Postres',   'Conito',                   6),
  ('Postres',   'Jamoncillo',               6),
  ('Postres',   'Semillas',                 5),
  ('Postres',   'Galleta estrella',         2),
  ('Postres',   'Galleta calcetín',         2),
  ('Postres',   'Empanada',                 6),
  ('Postres',   'Galleta chocolate',        2),
  -- Conservas (8)
  ('Conservas', 'Dulce de Mango',         100),
  ('Conservas', 'Dulce de Higo',          100),
  ('Conservas', 'Dulce de Chabacano',     100),
  ('Conservas', 'Durazno en Almíbar',     180),
  ('Conservas', 'Dulce de Higo Gde',      200),
  ('Conservas', 'Frasco de Nopales',       80),
  ('Conservas', 'Vino',                   150),
  ('Conservas', 'Chile Güero',             25),
  -- Servicio (1)
  ('Extras',    'Salsa extra',              5)
) as v (categoria, nombre, precio)
join public.categorias c on c.nombre = v.categoria
where not exists (select 1 from public.productos p where p.nombre = v.nombre);

-- --- 3. La gordita ---------------------------------------------------------------------
-- Un solo producto. Los 16 botones "Gordita de rajas"... del paso 5 son este producto con
-- el guiso preelegido, no filas aparte.
insert into public.productos
  (categoria_id, nombre, precio_venta, precio_empleado, activo, grupos_modificadores)
select c.id, 'Gordita', 14, 12, true, '{tortilla,guiso,extra}'
from public.categorias c
where c.nombre = 'Gorditas'
  and not exists (select 1 from public.productos p where p.nombre = 'Gordita');

-- --- 4. Guisos (16) --------------------------------------------------------------------
-- Solo Queso y Requeson cobran la comision de $2, y solo cuando van solos (la pantalla
-- lo decide con precio_combinada del grupo). Los de nombre compuesto van en 0.
insert into public.modificadores (grupo, nombre, precio_delta, activo) values
  ('guiso', 'Picadillo Verde',    0, true),
  ('guiso', 'Picadillo Rojo',     0, true),
  ('guiso', 'Barbacoa',           0, true),
  ('guiso', 'Papa con Queso',     0, true),
  ('guiso', 'Huevo Verde',        0, true),
  ('guiso', 'Huevo Rojo',         0, true),
  ('guiso', 'Nopales con Huevo',  0, true),
  ('guiso', 'Nopales Rojos',      0, true),
  ('guiso', 'Discada',            0, true),
  ('guiso', 'Chicharrón',         0, true),
  ('guiso', 'Frijoles con Queso', 0, true),
  ('guiso', 'Frijoles Rojos',     0, true),
  ('guiso', 'Rajas',              0, true),
  ('guiso', 'Requesón',           2, true),
  ('guiso', 'Queso',              2, true),
  ('guiso', 'Surtidas',           0, true)
on conflict (grupo, nombre) do nothing;

-- --- 5. Parejas sin comision (6) -------------------------------------------------------
-- Hoja EXCEPCIONES: "guiso" + "se le agrega". Pedidas juntas y solas cuestan el precio
-- base, sin comision ni recargo de combinada (confirmado el 2026-12-11).
insert into public.modificador_excepciones (modificador_id, con_modificador_id, motivo)
select a.id, b.id, v.motivo
from (values
  ('Papa con Queso',     'Queso',              'Ya lo lleva'),
  ('Frijoles con Queso', 'Queso',              'Ya lo lleva'),
  ('Frijoles Rojos',     'Queso',              'Ya lo lleva'),
  ('Rajas',              'Queso',              'Regla del local'),
  ('Rajas',              'Frijoles con Queso', 'Regla del local'),
  ('Rajas',              'Frijoles Rojos',     'Regla del local')
) as v (guiso, agregado, motivo)
join public.modificadores a on a.grupo = 'guiso' and a.nombre = v.guiso
join public.modificadores b on b.grupo = 'guiso' and b.nombre = v.agregado
on conflict (modificador_id, con_modificador_id) do nothing;

-- --- Verificacion (solo lectura) -------------------------------------------------------
-- Productos por categoria. Esperado, sin contar los 3 de prueba: Bebidas 23, Conservas 8,
-- Extras 1, Gorditas 1, Postres 9 = 42.
select c.nombre as categoria, count(*) as productos
from public.productos p join public.categorias c on c.id = p.categoria_id
where p.activo
  and p.nombre not in ('Gordita de chicharrón', 'Gordita de Huevo Verde', 'Coca-Cola 600 ml')
group by c.nombre order by c.nombre;

-- La gordita con sus grupos
select nombre, precio_venta, precio_empleado, grupos_modificadores
from public.productos where nombre = 'Gordita';

-- 16 guisos; con precio_delta 2 solo Queso y Requeson
select nombre, precio_delta from public.modificadores
where grupo = 'guiso' order by precio_delta desc, nombre;

-- 6 parejas
select a.nombre as guiso, b.nombre as con, e.motivo
from public.modificador_excepciones e
join public.modificadores a on a.id = e.modificador_id
join public.modificadores b on b.id = e.con_modificador_id
order by a.nombre, b.nombre;
