# 017 — Impacto

Revisado en la base el 2026-12-12 (solo lectura).

## Lo que hay hoy

- `productos` (45, 42 activos), `categorias` (10: 6 principales y 4 hijas de Bebidas),
  `mesas` (4), `modificadores` (16 guisos, 2 tortillas, 1 extra), `modificador_grupos` (3),
  `modificador_excepciones` (6 parejas). `anon` tiene **solo `SELECT`** (más los privilegios de
  sobra de la deuda 014) y una política de lectura en cada una. Nadie puede escribirlas desde el
  navegador: hoy se cargan por script.
- `empleados` (1, admin) y `roles_sistema` (`admin`, `cajero`): sin política y sin `SELECT` para
  `anon`, a propósito (hash y sueldo). `numero_empleado` es único; `sueldo_semanal` y
  `password_hash` son `not null`.
- Llaves foráneas que impiden borrar: `orden_items.producto_id`, `orden_item_modificadores
  .modificador_id`, `ordenes.mesa_id`, y casi todo lo que cita `empleados.id`. Por eso todo se
  **desactiva**, no se borra (la única excepción es quitar una pareja sin comisión).
- Sin nombres repetidos entre los productos activos; `categorias.nombre`, `mesas.numero`,
  `(modificadores.grupo, nombre)` y `puestos.nombre` ya son únicos en la base.
- `login_empleado` devuelve el empleado y el navegador lo guarda en `localStorage`. No hay
  nada más: **la base no sabe quién tiene la sesión**. Cualquier RPC que reciba
  `p_empleado_id` confía en un dato que se puede falsear con la llave pública.

## La decisión de fondo: sesión verificada por la base

Un cambio de catálogo (un precio, un empleado admin nuevo) no puede depender del id que manda el
navegador. Para cancelar (plan 016) se pide la contraseña de un admin en cada cancelación; para
administrar catálogos eso sería pedirla en cada guardado.

Propuesta: **token de sesión**.
- `iniciar_sesion(numero, password)` hace lo mismo que `login_empleado` y además crea una fila en
  `sesiones_empleado` con un token aleatorio (uuid v4) que vence a las 16 horas. Devuelve
  también el nombre del rol.
- El navegador guarda el token junto con el empleado. Las RPC de administración reciben
  `p_token`; la base busca la sesión, comprueba que no venció ni se cerró, que el empleado sigue
  activo y que es `admin`. Si no, rechaza.
- `cerrar_sesion(token)` invalida el token al salir.
- La tabla de sesiones no es legible ni escribible por `anon`: el token solo se conoce si se
  entró con contraseña.
- El resto de las pantallas sigue igual. Este mismo token es la base del plan de roles y
  permisos, que podrá dejar de confiar en `p_empleado_id` en caja y cobro.

Costo: una sesión iniciada antes del cambio no tiene token; al desplegar el paso 2, el POS pide
entrar de nuevo una vez.

## Bitácora

`bitacora_catalogos`: fecha, quién, tabla, registro, acción (`alta`, `cambio`, `quitar`) y el
renglón antes y después en `jsonb` (sin `password_hash`; un cambio de contraseña se anota sin
valores). Solo la escriben las RPC; `anon` no la lee. La consultará el módulo de reportes.

## Scripts (los ejecuta el usuario)

| Script | Qué hace | Tipo |
|---|---|---|
| `01_ddl_sesiones_y_bitacora.sql` | crea `sesiones_empleado` y `bitacora_catalogos`, con RLS y sin permisos para `anon` | DDL aditivo |
| `02_fn_sesion.sql` | `iniciar_sesion`, `cerrar_sesion`, `admin_de_sesion` (interna, sin `EXECUTE` para `anon`), `nombres_empleados` | fn |
| `03_fn_admin_catalogos.sql` | `admin_guardar_producto`, `admin_guardar_categoria`, `admin_guardar_modificador`, `admin_guardar_precio_combinada`, `admin_agregar_pareja`, `admin_quitar_pareja`, `admin_guardar_mesa` | fn |
| `04_fn_admin_empleados.sql` | `admin_listar_empleados`, `admin_guardar_empleado` | fn |
| `05_rls_quitar_login_viejo.sql` | **al final**, cuando el login use `iniciar_sesion`: quita `EXECUTE` de `login_empleado` a `anon` | rls, se escribe al final |
| `99_rollback_catalogos_admin.sql` | deshace 04 a 01 | destructivo: borra sesiones y bitácora |

Las tablas de catálogo **no** reciben `INSERT`/`UPDATE` para `anon`: se escriben solo por RPC.

## Archivos

| Paso | Archivos |
|---|---|
| Sesión con token | `js/core/datos.js` (`login`, `cerrarSesion`), `js/pantallas/index.js`, `js/core/sesion.js` (sesión sin token → login; `esAdmin()`), `js/core/shell.js` (menú "Catálogos" y "Empleados" solo para admin) |
| Pantalla Catálogos | `catalogos.html` (nueva), `js/pantallas/catalogos.js`, `js/core/datos.js`, `css/03-pantallas.css` |
| Pantalla Empleados | `empleados.html` (nueva), `js/pantallas/empleados.js`, `js/core/datos.js`, `css/03-pantallas.css` |
| Nombres de empleados | `js/core/datos.js`, `js/pantallas/caja.js`, `js/pantallas/historial.js`, y donde se imprime el corte |
| Todas | `?v=` de las rutas en todos los `.html` |

Catálogos va en una pantalla con pestañas (Productos, Categorías, Gordita, Mesas) y Empleados en
otra: los datos de empleados son sensibles y su lógica (contraseña, rol, último admin) es
distinta. Las dos se arman con los componentes de `design-system.md` (tabla, diálogo, campo,
insignia).

## Deuda que toca

- **004** (tablas con RLS y sin políticas): `roles_sistema` y `empleados` siguen sin política, a
  propósito; se leen por RPC. No la cierra.
- **014** (privilegios de más de `anon`): las tablas nuevas nacen con `revoke all`. Lo demás sigue
  en la 014.
- La limitación del plan 016 ("el nombre de quien abrió o cerró solo sale si es quien tiene la
  sesión") se resuelve en el paso 7.
