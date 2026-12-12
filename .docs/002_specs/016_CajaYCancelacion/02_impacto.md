# 016 — Impacto

Revisado en la base el 2026-12-12 (solo lectura).

## Lo que hay hoy

- No existe ninguna tabla de caja. `gastos` y `pagos_gasto` existen, vacías, y no entran aquí.
- `pagos_venta`: `orden_id`, `metodo_pago` (el check admite `efectivo`, `tarjeta`,
  `transferencia`, `otro`), `monto`, `cobrado_por`, `fecha`. `anon` tiene `INSERT` directo con
  política: cualquiera con la llave pública puede registrar un pago sin pasar por
  `cobrar_items`.
- `cobrar_items(orden, items, metodo, empleado)` registra **un** pago con **un** método y cierra
  la cuenta si ya no queda nada.
- `ordenes.estado` admite `cancelada`, pero no hay ninguna (0) ni columnas para el motivo.
- `roles_sistema`: `admin` y `cajero`. Un solo empleado, admin. `login_empleado` devuelve
  `rol_sistema_id` y el navegador no lo usa.
- `pgcrypto` está en el esquema `extensions` (lo usa `login_empleado`).

## Por qué los permisos van en la base

El navegador manda `p_empleado_id` y lo puede falsear cualquiera que tenga la llave pública.
Por eso cancelar no confía en él: la RPC verifica **el número y la contraseña de un admin** con
`bcrypt`, igual que el login. Abrir, mover y cerrar caja sí aceptan el id del navegador, porque
no hay rol que restringir; solo queda como registro de quién fue.

Las tablas nuevas se leen con `select` (RLS y `GRANT`) y **solo se escriben por RPC**.

## Scripts (los ejecuta el usuario)

| Script | Qué hace | Tipo |
|---|---|---|
| `01_ddl_caja_y_cancelacion.sql` | crea `cortes_caja` y `movimientos_caja`; agrega a `pagos_venta` `corte_id`, `efectivo_recibido` y `cambio`; agrega a `ordenes` las columnas de la cancelación | DDL aditivo |
| `02_rls_caja.sql` | RLS y `select` para `anon` en las dos tablas nuevas; sin escritura directa | rls |
| `03_fn_caja.sql` | `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja` | fn |
| `04_fn_cobrar_items_pagos.sql` | `cobrar_items_pagos`: varios pagos, exige caja abierta, guarda recibido y cambio | fn |
| `05_fn_cancelar_orden.sql` | `cancelar_orden` con autorización de admin | fn |
| `06_rls_cerrar_cobro_viejo.sql` | **después** de probar todo: quita `cobrar_items` viejo y el `INSERT` directo en `pagos_venta` | rls, se escribe al final |
| `99_rollback_caja_y_cancelacion.sql` | deshace 05 a 01 | destructivo: borra cortes y movimientos |

## Archivos

| Paso | Archivos |
|---|---|
| Cobro: pago dividido, recibido, caja cerrada | `pos.html`, `js/pantallas/pos.js`, `js/core/datos.js`, `js/core/ticket.js` (si hace falta) |
| Caja: abrir, movimientos, corte | `caja.html` (nueva), `js/pantallas/caja.js`, `js/core/datos.js`, `js/core/shell.js` (menú), `css/03-pantallas.css`, `dashboard` (estado de la caja) |
| Cancelar | `js/core/datos.js`, un diálogo compartido en `js/core/` (lo usan Pedidos, Cuentas e Historial), `pedidos.js`, `cuentas.js`, `historial.js` |

## Deuda que toca

- **008** (no se guarda lo recibido): se cierra con este plan.
- **014** (privilegios de más de `anon`): el script `06` quita el `INSERT` de `pagos_venta`; lo
  demás sigue en la 014.
