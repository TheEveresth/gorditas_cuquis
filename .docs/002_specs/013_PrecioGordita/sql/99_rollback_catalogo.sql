-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      013_PrecioGordita     Paso: rollback de 04 y 05
-- Proposito: deshacer el seed del catalogo y reactivar los 3 productos de prueba.
-- Requiere:  04_seed_catalogo.sql
-- Rollback:  irreversible si ya hay ventas con el catalogo nuevo: ver abajo
-- Verificar: la consulta del final; 0 productos del seed, 0 guisos, 0 parejas.
-- Si tambien se va a correr 99_rollback_modificadores.sql, este va PRIMERO: aquel borra las
-- tablas de modificadores y este las necesita.

-- Solo sirve ANTES de vender con el catalogo nuevo. Un producto o un guiso que ya tenga
-- renglones de cuenta no se puede borrar (llave foranea) y no se debe: es historia de ventas.
-- La consulta de abajo lo dice. Si alguno no es 0, DETENERSE: en lugar de borrar, se
-- desactiva desde la pantalla de catalogos o con otro script.

-- Antes (solo lectura): renglones de cuenta que ya usan el catalogo nuevo. Deben ser 0.
select
  (select count(*) from public.orden_items oi
     join public.productos p on p.id = oi.producto_id
    where p.created_at >= '2026-12-11'
      and p.nombre not in ('Gordita de chicharrón', 'Gordita de Huevo Verde',
                           'Coca-Cola 600 ml'))                     as renglones_productos,
  (select count(*) from public.orden_item_modificadores oim
     join public.modificadores m on m.id = oim.modificador_id
    where m.grupo = 'guiso')                                         as renglones_guisos;

-- Orden inverso al del seed.
delete from public.modificador_excepciones e
where e.modificador_id in (select id from public.modificadores where grupo = 'guiso');

delete from public.modificadores where grupo = 'guiso';

delete from public.productos p
where p.created_at >= '2026-12-11'
  and p.nombre in (
    'Gordita',
    'Refresco 600ml', 'Refresco 400ml', 'Refresco 400ml Sabor', 'Refresco chico vidrio',
    'Refresco 355ml', 'Refresco 500ml', 'Refresco 600ml light', 'Refresco lata',
    'Jugo lata', 'Jugo Pulpy', 'Jugo vidrio', 'Jugo Frut', 'Jugo Frutsi', 'Jugo caja',
    'Powerade', 'Fuzetea', 'Agua mineral', 'Agua natural', 'Agua Jamaica', 'Agua Limón',
    'Yakult', 'Café', 'Té',
    'Dona', 'Churro', 'Conito', 'Jamoncillo', 'Semillas', 'Galleta estrella',
    'Galleta calcetín', 'Empanada', 'Galleta chocolate',
    'Dulce de Mango', 'Dulce de Higo', 'Dulce de Chabacano', 'Durazno en Almíbar',
    'Dulce de Higo Gde', 'Frasco de Nopales', 'Vino', 'Chile Güero',
    'Salsa extra')
  and not exists (select 1 from public.orden_items oi where oi.producto_id = p.id);

-- Las categorias nuevas, solo si quedaron vacias.
delete from public.categorias c
where c.nombre in ('Postres', 'Conservas')
  and not exists (select 1 from public.productos p where p.categoria_id = c.id);

-- Deshace 05_data_desactivar_prueba.sql
update public.productos
set activo = true
where id in ('06d768dd-4693-41c5-b00c-ba44ce1c6bbc',
             '42304f2e-456b-422d-8b88-96f3f7da9f64',
             'c23f86be-6eba-4b0e-813f-ef530e8a1702')
  and not activo;

-- Verificacion (solo lectura): todo en 0 y los 3 de prueba activos
select
  (select count(*) from public.productos where created_at >= '2026-12-11') as productos_seed,
  (select count(*) from public.modificadores where grupo = 'guiso')        as guisos,
  (select count(*) from public.modificador_excepciones)                    as parejas,
  (select count(*) from public.productos
    where id in ('06d768dd-4693-41c5-b00c-ba44ce1c6bbc',
                 '42304f2e-456b-422d-8b88-96f3f7da9f64',
                 'c23f86be-6eba-4b0e-813f-ef530e8a1702') and activo)     as prueba_activos;
