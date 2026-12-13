-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      018_UsuariosRolesPermisos    Paso: 1
-- Proposito: los 16 permisos del sistema y lo que lleva cada rol de arranque: admin todo,
--            cajero la operacion de hoy.
-- Requiere:  01
-- Rollback:  99_rollback_usuarios_roles_permisos.sql
-- Verificar: la consulta del final da admin = 16 y cajero = 10.
-- Idempotente: si un permiso ya existe solo actualiza su nombre, tipo, descripcion y orden; no
-- quita permisos que un admin le haya agregado despues a un rol.

insert into public.permisos (clave, nombre, tipo, descripcion, orden) values
  ('panel',                 'Panel',                         'pantalla', 'Resumen del día',                                      10),
  ('nueva_orden',           'Nueva orden',                   'pantalla', 'Tomar y editar órdenes',                               20),
  ('mesas',                 'Mesas',                         'pantalla', 'Mapa de mesas y cuentas de mesa',                      30),
  ('pedidos',               'Pedidos',                       'pantalla', 'Cola de cocina y seguimiento',                         40),
  ('cobro',                 'Cobro',                         'pantalla', 'Cobrar una cuenta',                                    50),
  ('historial',             'Historial',                     'pantalla', 'Órdenes pasadas y reimpresión',                        60),
  ('caja',                  'Caja',                          'pantalla', 'Estado de la caja y cortes anteriores',                70),
  ('catalogos',             'Catálogos',                     'pantalla', 'Productos, categorías, gordita y mesas',               80),
  ('empleados',             'Empleados',                     'pantalla', 'El personal del negocio',                              90),
  ('usuarios',              'Usuarios',                      'pantalla', 'Quién entra al sistema y con qué rol',                100),
  ('roles',                 'Roles',                         'pantalla', 'Roles y sus permisos',                                110),
  ('cancelar_pedido',       'Cancelar un pedido',            'accion',   'Pedir la cancelación de una orden sin pagos',         200),
  ('autorizar_cancelacion', 'Autorizar cancelación',         'accion',   'Cancelar sin pedir autorización y autorizar a otros', 210),
  ('caja_corte',            'Abrir caja y hacer el corte',   'accion',   'Abrir la caja con su fondo y cerrarla con el corte',  220),
  ('caja_movimientos',      'Entradas y retiros',            'accion',   'Meter o sacar efectivo de la caja sin ser venta',     230),
  ('ver_sueldos',           'Ver sueldos',                   'accion',   'Ver y cambiar el sueldo en Empleados',                240)
on conflict (clave) do update
  set nombre = excluded.nombre, tipo = excluded.tipo,
      descripcion = excluded.descripcion, orden = excluded.orden;

-- admin: todos.
insert into public.rol_permisos (rol_id, permiso)
select r.id, p.clave
  from public.roles_sistema r
 cross join public.permisos p
 where r.nombre = 'admin'
on conflict do nothing;

-- cajero: lo que puede hacer hoy (cancelar pide la autorizacion de otro).
insert into public.rol_permisos (rol_id, permiso)
select r.id, p.clave
  from public.roles_sistema r
  join public.permisos p
    on p.clave in ('panel', 'nueva_orden', 'mesas', 'pedidos', 'cobro', 'historial', 'caja',
                   'cancelar_pedido', 'caja_corte', 'caja_movimientos')
 where r.nombre = 'cajero'
on conflict do nothing;

-- Verificar
select r.nombre as rol, count(rp.permiso) as permisos
  from public.roles_sistema r
  left join public.rol_permisos rp on rp.rol_id = r.id
 group by r.nombre
 order by r.nombre;
