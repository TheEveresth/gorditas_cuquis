# 019 — Tomar órdenes, cobrar y la caja no revisan permisos en la base

**Riesgo:** medio · **Estado:** abierta · Detectada el 2026-12-12 (cierre del plan
[018](../002_specs/018_UsuariosRolesPermisos/), límite aceptado en su spec)

Desde el plan 018 cada usuario tiene permisos (pantallas y acciones) y las RPC de catálogos,
empleados, usuarios, roles y cancelación reciben el **token** y los revisan en la base. Las
operaciones del día no:

| Operación | Cómo escribe | Quién dice que se hizo |
|---|---|---|
| Crear y editar órdenes, renglones, paquetes, modificadores | directo en las tablas (`insert`/`update`/`delete` de `anon`) | `ordenes.empleado_id`, lo manda el navegador |
| Cobrar | `cobrar_items_pagos(…, p_empleado_id)` | el id que manda el navegador |
| Abrir caja, entrada o retiro, corte | `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja` con `p_empleado_id` | el id que manda el navegador |
| Avanzar la preparación, cerrar una cuenta pagada | `update` directo, `cerrar_orden_pagada` | nadie |

Para esas, los permisos `nueva_orden`, `cobro`, `pedidos`, `caja_corte` y `caja_movimientos`
solo los respeta la pantalla (botones ocultos y redirección de `sesion.js`).

## Por qué importa

- Alguien con la llave `publishable` (está en `conexion.js`, es pública) puede llamar a esas
  RPC o escribir en esas tablas sin sesión, y poner el id de otro empleado como autor.
- En el día a día del local el riesgo es bajo: hace falta saber usar la API a mano. Pero el
  registro de "quién cobró" o "quién hizo el corte" no es una prueba.

## Cómo se cierra

Un plan propio: versiones de esas RPC con `p_token` que saquen el empleado de la sesión y
revisen el permiso (`sesion_con_permiso`), cambiar `datos.js` para mandarlo, y al final quitarle
a `anon` el `insert`/`update`/`delete` directo en `ordenes`, `orden_items`, `orden_paquetes` y
`orden_item_modificadores` (la captura pasaría a una RPC). Toca la deuda
[014](014_PrivilegiosDeMasAnon.md): conviene hacerlas juntas.
