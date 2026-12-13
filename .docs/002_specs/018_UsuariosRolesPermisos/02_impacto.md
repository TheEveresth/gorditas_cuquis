# 018 — Impacto

Revisado en la base el 2026-12-12 (solo lectura).

## Lo que hay hoy

- `empleados` (1 fila: el dueño, admin, sueldo $0) guarda en la misma tabla los datos de la
  persona, `password_hash` (not null) y `rol_sistema_id`. `numero_empleado` es único.
- `roles_sistema`: `admin` y `cajero`, con `nombre` único y sin columna `activo`. Sin tabla de
  permisos.
- 18 columnas apuntan a `empleados.id` (órdenes, pagos, caja, cancelaciones, nómina, sesiones,
  bitácora…). **No cambian**: lo registrado sigue citando al empleado, y un usuario es siempre
  un empleado.
- Funciones que leen la contraseña o el rol del empleado: `login_empleado` (vieja, se revoca en
  el 017), `iniciar_sesion`, `admin_de_sesion`, `admin_listar_empleados`,
  `admin_guardar_empleado` y `cancelar_orden`.
- `puestos` y `empleado_puestos` existen, vacías; no entran en este plan.

## Diseño en la base

```
permisos          clave text pk, nombre, tipo ('pantalla' | 'accion'), descripcion, orden
roles_sistema     + activo boolean (ya tiene id, nombre único, descripcion)
rol_permisos      rol_id -> roles_sistema, permiso -> permisos          (pk: los dos)
usuarios          id, empleado_id -> empleados (único), password_hash, rol_id -> roles_sistema,
                  activo, created_at
usuario_permisos  usuario_id -> usuarios, permiso -> permisos           (los extras)
```

- **Entrada**: número de empleado + contraseña del usuario. Entra si el empleado y el usuario
  están activos y el rol también.
- `sesiones_empleado` se queda como está (por `empleado_id`): usuario y empleado son 1 a 1.
- **Permisos efectivos** = los del rol + los extras. Se calculan en la base
  (`permisos_de_empleado`, interna) y se mandan al navegador al entrar.
- `sesion_con_permiso(token, permiso)` (interna) sustituye la revisión "es admin": devuelve el
  empleado o lanza "Tu sesión venció" / "No tienes permiso para …".
- `admin_de_sesion(token)` se redefine como `sesion_con_permiso(token, 'catalogos')`: la usan
  solo las siete funciones de catálogos del 017, así no se reescriben.
- **Candado contra dejar el sistema sin administrador**: después de guardar un usuario o un rol
  se revisa que quede al menos un usuario activo (con empleado y rol activos) con los permisos
  `usuarios` y `roles`. Si no, error y no se guarda nada.
- `permisos` es legible por `anon` (solo nombres de permisos, nada sensible). `usuarios`,
  `rol_permisos` y `usuario_permisos` no: se leen por RPC con token.
- Cancelar: función nueva `cancelar_pedido(p_token, …)` (no se puede reusar el nombre
  `cancelar_orden`: tendría los mismos tipos de argumentos). La vieja se borra al cierre.

## Permisos y roles de arranque

| Clave | Tipo | `admin` | `cajero` |
|---|---|---|---|
| `panel`, `nueva_orden`, `mesas`, `pedidos`, `cobro`, `historial`, `caja` | pantalla | sí | sí |
| `catalogos`, `empleados`, `usuarios`, `roles` | pantalla | sí | no |
| `cancelar_pedido` | acción | sí | sí |
| `autorizar_cancelacion` | acción | sí | no |
| `caja_corte` (abrir caja y hacer el corte) | acción | sí | sí |
| `caja_movimientos` (entradas y retiros) | acción | sí | sí |
| `ver_sueldos` | acción | sí | no |

Es lo que cada rol puede hacer hoy. Pantalla → permiso: `dashboard` → `panel`,
`tomar-orden` → `nueva_orden`, `mesas` y `cuentas` → `mesas`, `pos` → `cobro`; las demás, su
mismo nombre.

## Scripts

| Script | Qué hace | Cuándo |
|---|---|---|
| `01_ddl_usuarios_roles_permisos.sql` | tablas nuevas, `roles_sistema.activo`, RLS y permisos | paso 1 |
| `02_seed_permisos_y_roles.sql` | los 16 permisos y lo que lleva cada rol | paso 1 |
| `03_data_usuarios_desde_empleados.sql` | un usuario por cada empleado con contraseña (hoy, 1) | paso 1 |
| `04_fn_sesion_permisos.sql` | `permisos_de_empleado`, `sesion_con_permiso`, `iniciar_sesion` con permisos, `admin_de_sesion` redefinida | paso 1 |
| `05_fn_admin_usuarios_roles.sql` | listar y guardar usuarios y roles, empleados sin usuario | paso 1 |
| `06_fn_admin_empleados_personal.sql` | empleados sin contraseña ni rol; sueldo según permiso | paso 1 |
| `07_fn_cancelar_pedido.sql` | cancelar con token y permisos | paso 1 |
| `08_ddl_quitar_login_viejo_empleados.sql` | **destructivo**: quita `password_hash` y `rol_sistema_id` de `empleados` y las funciones viejas | paso 8, con respaldo |
| `99_rollback_usuarios_roles_permisos.sql` | deshace 01–07 | si hace falta |

`04` y `06` cambian lo que devuelven `iniciar_sesion` y `admin_listar_empleados` (se borran y
se crean de nuevo). Hasta que se publique el paso 2, la app de hoy sigue entrando: el
`iniciar_sesion` nuevo devuelve las mismas columnas más `permisos`. La pantalla de Empleados de
hoy deja de guardar cuando corra `06`, hasta el paso 3.

## Archivos por paso

| Paso | Archivos |
|---|---|
| 2 | `js/core/datos.js`, `js/core/sesion.js`, `js/core/shell.js`, `js/pantallas/index.js`, `catalogos.js`, `empleados.js` |
| 3 | `empleados.html`, `js/pantallas/empleados.js`, `datos.js` |
| 4 | `usuarios.html`, `js/pantallas/usuarios.js`, `datos.js`, `shell.js`, `03-pantallas.css` |
| 5 | `roles.html`, `js/pantallas/roles.js`, `datos.js`, `shell.js`, `03-pantallas.css` |
| 6 | `js/core/cancelacion.js`, `datos.js` |
| 7 | `js/pantallas/caja.js` |
| 8 | `sql/08`, `esquema-bd.md`, `mapa-sistema.md`, `decisiones.md` (propuesta), `AGENTS.md`, `MEMORY.md` (propuesta) |

## Deuda que roza

- **014** (privilegios de más para `anon`): la operación sigue sin token; el permiso de esas
  pantallas es solo del navegador. Se anota en la deuda al cerrar.
- **Plan 017**: su paso 6 (Empleados con contraseña y rol) queda reemplazado por los pasos 3 y 4
  de aquí; el 017 sigue con su paso 7 (nombres) y su cierre.
