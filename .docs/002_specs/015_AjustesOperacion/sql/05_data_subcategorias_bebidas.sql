-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      015_AjustesOperacion  Paso: 7
-- Proposito: crear Jugos, Aguas, Refrescos y Especiales dentro de Bebidas y mover ahi las bebidas.
-- Requiere:  02_ddl_subcategorias_y_folio.sql. Correrlo JUNTO con la version del POS que ya
--            entiende subcategorias: con la version anterior, las bebidas movidas se ven como
--            categorias sueltas.
-- Rollback:  99_rollback_ajustes_operacion.sql
-- Verificar: la consulta del final: 6 jugos, 4 aguas, 8 refrescos, 5 especiales; 0 activas en Bebidas.

-- Las cuatro subcategorias, solo si no existen.
insert into public.categorias (nombre, padre_id, activa)
select s.nombre, b.id, true
from (values ('Jugos'), ('Aguas'), ('Refrescos'), ('Especiales')) as s (nombre)
cross join (select id from public.categorias where nombre = 'Bebidas' and padre_id is null) b
where not exists (
  select 1 from public.categorias c where c.nombre = s.nombre and c.padre_id = b.id
);

-- Antes: las bebidas activas que se van a mover (eran 23 el 2026-12-12; la inactiva se queda).
select count(*) as por_mover
from public.productos p
join public.categorias c on c.id = p.categoria_id
where c.nombre = 'Bebidas' and c.padre_id is null and p.activo;

with bebidas as (
  select id from public.categorias where nombre = 'Bebidas' and padre_id is null
), destino (producto, sub) as (
  values ('Jugo caja', 'Jugos'), ('Jugo vidrio', 'Jugos'), ('Jugo Pulpy', 'Jugos'),
         ('Jugo Frutsi', 'Jugos'), ('Jugo lata', 'Jugos'), ('Jugo Frut', 'Jugos'),
         ('Agua Jamaica', 'Aguas'), ('Agua Limón', 'Aguas'), ('Agua mineral', 'Aguas'),
         ('Agua natural', 'Aguas'),
         ('Refresco 400ml', 'Refrescos'), ('Refresco 400ml Sabor', 'Refrescos'),
         ('Refresco 355ml', 'Refrescos'), ('Refresco 500ml', 'Refrescos'),
         ('Refresco 600ml', 'Refrescos'), ('Refresco 600ml light', 'Refrescos'),
         ('Refresco lata', 'Refrescos'), ('Refresco chico vidrio', 'Refrescos'),
         ('Café', 'Especiales'), ('Té', 'Especiales'), ('Yakult', 'Especiales'),
         ('Fuzetea', 'Especiales'), ('Powerade', 'Especiales')
)
update public.productos p
   set categoria_id = sub.id
  from destino d
  join public.categorias sub on sub.nombre = d.sub and sub.padre_id = (select id from bebidas)
 where p.nombre = d.producto
   and p.categoria_id = (select id from bebidas)
   and p.activo;

select coalesce(sub.nombre, 'Bebidas (sin mover)') as subcategoria, count(*) as productos
from public.productos p
join public.categorias sub on sub.id = p.categoria_id
left join public.categorias padre on padre.id = sub.padre_id
where p.activo and (padre.nombre = 'Bebidas' or (sub.nombre = 'Bebidas' and sub.padre_id is null))
group by 1 order by 1;
