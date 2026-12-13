-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      020_ClavesComanda    Paso: 3
-- Proposito: cargar las claves acordadas con el dueno.
-- Requiere:  01. Claves acordadas el 2026-12-12 (paso 1). Las que no coincidan con la cocina
--            se corrigen despues desde Catalogos > Gordita; no hace falta volver a correr esto.
-- Rollback:  update public.modificadores set clave = null;  (o volver a correr con otras)
-- Verificar: la consulta del final no devuelve filas.
-- Idempotente: solo escribe la clave; se puede volver a correr con la tabla corregida.
-- Cambios de clave posteriores se hacen desde Catalogos > Gordita (quedan en la bitacora).

update public.modificadores m
   set clave = v.clave
  from (values
    ('tortilla', 'Maíz',               'M'),
    ('tortilla', 'Harina',             'H'),
    ('guiso',    'Barbacoa',           'B'),
    ('guiso',    'Chicharrón',         'CH'),
    ('guiso',    'Discada',            'DIS'),
    ('guiso',    'Frijoles con Queso', 'FQ'),
    ('guiso',    'Frijoles Rojos',     'FR'),
    ('guiso',    'Huevo Rojo',         'HR'),
    ('guiso',    'Huevo Verde',        'HV'),
    ('guiso',    'Nopales con Huevo',  'NH'),
    ('guiso',    'Nopales Rojos',      'NR'),
    ('guiso',    'Papa con Queso',     'PQ'),
    ('guiso',    'Picadillo Rojo',     'PR'),
    ('guiso',    'Picadillo Verde',    'PV'),
    ('guiso',    'Queso',              'Q'),
    ('guiso',    'Rajas',              'R'),
    ('guiso',    'Requesón',           'REQ'),
    ('guiso',    'Surtidas',           'S'),
    ('extra',    'Pico de gallo',      'PG')
  ) as v(grupo, nombre, clave)
 where m.grupo = v.grupo
   and m.nombre = v.nombre
   and m.clave is distinct from v.clave;

-- Verificar: tortillas y guisos activos que se quedaron sin clave
select grupo, nombre
  from public.modificadores
 where activo and grupo in ('tortilla', 'guiso') and clave is null
 order by grupo, nombre;
