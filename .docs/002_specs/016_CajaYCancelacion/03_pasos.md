# 016 — Pasos

Los scripts de `sql/` **los ejecuta el usuario**, no el agente. El código de cada paso se
escribe cuando sus scripts ya corrieron, para poder probarlo de verdad.

---

## Paso 1 — Base: tablas, permisos y funciones

Archivos: `sql/01` a `sql/05`, en orden.
Criterio de aceptación: después de correrlos, con consultas de solo lectura:
- existen `cortes_caja` y `movimientos_caja`, con RLS y solo `SELECT` para `anon`;
- existen las columnas nuevas de `pagos_venta` y `ordenes`;
- `anon` tiene `EXECUTE` en `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja`,
  `cobrar_items_pagos` y `cancelar_orden`;
- la consulta del final de cada script devuelve lo que dice su encabezado.

Pendiente de ejecutar: `sql/01` a `sql/05`.

## Paso 2 — Pantalla Caja: abrir, entradas y retiros, corte

Archivos: `caja.html`, `js/pantallas/caja.js`, `js/core/datos.js`, `js/core/shell.js`,
`css/03-pantallas.css`, `dashboard.html` y `js/pantallas/dashboard.js`.

- Sin caja abierta: un formulario para el fondo inicial.
- Con caja abierta: cuándo se abrió y quién; los movimientos; un botón para cada uno de
  "Entrada", "Retiro" y "Hacer corte".
- El corte pide el efectivo contado y después muestra el esperado y la diferencia.
- El corte se imprime en 58 mm. Los cortes anteriores se pueden consultar y reimprimir.
- El panel muestra si la caja está abierta.

Criterio de aceptación: el usuario abre caja, registra un retiro, cobra una cuenta y hace el
corte. En `cortes_caja` quedan el fondo, las ventas por método, el retiro, el esperado y la
diferencia que se vio en pantalla.

## Paso 3 — Cobro: caja abierta, pago dividido, recibido y cambio

Archivos: `pos.html`, `js/pantallas/pos.js`, `js/core/datos.js`.

- Sin caja abierta, el botón de cobrar lleva a abrirla (o la abre ahí mismo, en un diálogo).
- "Dividir pago": el cajero anota cuánto va en efectivo, con lo recibido y su cambio; el resto
  va a tarjeta.
- El cobro usa `cobrar_items_pagos`. El ticket ya lista varios pagos.

Criterio de aceptación: una cuenta de $100 pagada con $60 en efectivo (recibe $100, cambio $40)
y $40 con tarjeta deja dos filas en `pagos_venta` con el `corte_id` de la caja abierta, y
`efectivo_recibido` y `cambio` solo en la de efectivo. El corte las suma donde corresponde.

## Paso 4 — Cancelar un pedido

Archivos: un diálogo compartido en `js/core/` (probablemente `orden.js` o uno nuevo),
`js/core/datos.js`, `pedidos.js`, `cuentas.js`, `historial.js`.

- "Cancelar pedido" solo en pedidos abiertos sin pagos.
- El diálogo pide el motivo (lista y texto) y la autorización de un admin: número y
  contraseña. Si quien entró es admin, su número ya viene escrito.
- En el Historial, el detalle de un cancelado muestra el motivo, quién lo pidió y quién
  autorizó.

Criterio de aceptación: un pedido de prueba sin pagos queda `cancelada` con su motivo y los dos
empleados. Un pedido con pagos rechaza la cancelación. Una contraseña equivocada no cancela.

## Paso 5 — Cerrar el camino viejo

Archivos: `sql/06_rls_cerrar_cobro_viejo.sql` (se escribe en este paso).
Solo después de que los pasos 2 a 4 se probaron de verdad: revocar `cobrar_items` de 4
argumentos y el `INSERT` directo en `pagos_venta`.

Criterio de aceptación: `anon` no tiene `INSERT` en `pagos_venta` ni `EXECUTE` en el
`cobrar_items` viejo, y el cobro sigue funcionando.
