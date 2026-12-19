# 021 — Impacto

## Base

| Objeto | Cambio |
|---|---|
| Todas las tablas y secuencias de `public` | se quitan `TRUNCATE`, `TRIGGER`, `REFERENCES`, `MAINTAIN` (tablas) y `UPDATE` (secuencias) a `anon` y `authenticated` |
| `pg_default_acl` de `postgres` en `public` | lo mismo, para que las tablas nuevas no nazcan con ellos |
| `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja` | versión con `p_token`; la de `p_empleado_id` se retira al final |
| `cobrar_items_pagos`, `cerrar_orden_pagada` | versión con `p_token` |
| RPC nuevas de captura y de cocina | crear orden, editarla, paquetes, renglones con su precio calculado en la base, estado de preparación |
| `ordenes`, `orden_paquetes`, `orden_items`, `orden_item_modificadores` | al final, `anon` solo lee: se quitan sus políticas y `GRANT` de escritura |

Permisos que revisa cada RPC (los de la tabla `permisos`): `nueva_orden` o `cobro` para capturar
(el POS también agrega renglones), `cobro` para cobrar, `pedidos` para la cocina, `caja_corte` y
`caja_movimientos` para la caja.

## Código

- `js/core/datos.js`: las operaciones de escritura reciben el token y llaman a las RPC.
- `js/pantallas/tomar-orden.js`, `pos.js`, `pedidos.js`, `caja.js`: pasan `empleado.token`.
- `js/core/gordita.js`: el precio que pinta sigue siendo el suyo, pero el que se guarda lo
  calcula la base. Las dos reglas tienen que dar lo mismo (`reglas-negocio.md`).
- Rutas `?v=` en los `.html` que cambien.

## Riesgo de orden

Desarrollo y producción comparten la base. Cada paso **agrega** la RPC nueva, cambia el código y
solo después, en otro script, **retira** lo viejo. Así un navegador con archivos viejos sigue
funcionando hasta el último paso.
