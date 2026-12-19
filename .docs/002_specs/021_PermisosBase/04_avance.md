# 021 — Avance

## 2026-12-13 — Plan escrito

Spec, impacto, pasos y el script `01` (con su rollback), a partir de la base revisada en solo
lectura ese día.

## 2026-12-18 — Pasos 1 y 2 cerrados

El usuario corrió `01`. Comprobado en solo lectura:
- La verificación 1 sale en 0 (antes, 31 tablas y secuencias).
- `pg_default_acl` de `postgres` en `public`: tablas `postgres=arwdDxtm | service_role=Dxtm`,
  secuencias `postgres=rwU | service_role=w`; ya no mencionan a `anon` ni a `authenticated`.
- `anon` conserva lo que usa el POS: `arwd` en `orden_items`, `orden_paquetes` y
  `orden_item_modificadores`, `arw` en `ordenes`, `r` en catálogos, pagos y caja, y `U` en
  `ordenes_folio_seq`.
- Las 22 tablas con RLS y sin políticas no tienen ningún privilegio para `anon` ni
  `authenticated`: están cerradas. Deudas 014 y 004 cerradas.

Sin verificar por el agente (escribe en la base): tomar una orden, cobrarla y abrir la caja con
el script ya corrido. Lo prueba el usuario en la app.

## 2026-12-18 — Paso 3 escrito (caja con token)

- `sql/02_fn_caja_con_token.sql`: `abrir_caja_sesion`, `registrar_movimiento_caja_sesion` y
  `cerrar_caja_sesion`. Nombres nuevos porque `(p_token uuid, p_fondo numeric)` choca con la
  firma de `abrir_caja`. Sacan el empleado de `sesion_con_permiso` (`caja_corte` para abrir y
  cerrar, `caja_movimientos` para entradas y retiros) y llaman a la función de siempre, sin
  copiar su lógica. `cerrar_caja_sesion` devuelve además `cerrado_por`.
- `datos.js`: `abrirCaja`, `registrarMovimientoCaja` y `cerrarCaja` reciben el token.
  `caja.js` y `pos.js` mandan `empleado.token`; el corte impreso toma `cerrado_por` de la base.
- Rutas en `?v=2026-12-18` en los 13 `.html` (`datos.js` lo cargan todos).

Verificado: `node --check` de los tres scripts; `caja.html` en la vista previa, con una sesión
sembrada y sin escribir: pinta la caja cerrada y los cortes, sin errores en consola, y
`datos.*` llama a las tres `*_sesion`.

Sin verificar: abrir, mover y cerrar la caja de verdad (escriben), y `pos.html`, que al cargar
guarda los totales de la orden. **Hasta correr el script 02, abrir caja y el corte fallan en
este código.** Al ver `pos.html` sin orden activa sale un error en consola (`cargarOrden` sigue
después del `alert`); viene de antes, no de este paso.

## 2026-12-18 — Paso 3 cerrado

El usuario corrió `02` y probó la caja en la app. Comprobado en solo lectura: las tres
`*_sesion` existen, `security definer`, `search_path=public`, `EXECUTE` solo para `postgres` y
`anon`. El corte #6 (abierto y cerrado el 18/12) y sus dos movimientos (entrada de $500.00,
retiro de $180.00) quedaron con el empleado de la sesión como autor.

No confirmado: que un usuario sin `caja_corte` reciba el rechazo de la base.
Datos de prueba que dejó: el corte #6 y sus dos movimientos; se borran con la limpieza previa
al despliegue.

## 2026-12-18 — Paso 4 escrito (cobro y cierre con token)

- `sql/03_fn_cobro_con_token.sql`:
  - `sesion_con_alguno(p_token, p_permisos[])`, interna (sin `EXECUTE` para `anon`): como
    `sesion_con_permiso`, pero basta uno de los permisos. La usará también la captura (paso 6).
  - `cobrar_items_pagos_sesion(p_token, p_orden_id, p_item_ids, p_pagos)`: permiso `cobro`; el
    `cobrado_por` es el empleado de la sesión.
  - `cerrar_orden_pagada_sesion(p_token, p_orden_id)`: `cobro` o `nueva_orden`.
  - Las tres llaman a la función de siempre, sin copiar su lógica.
- `datos.js`: `cobrarItemsPagos(token, …)` y `cerrarOrdenPagada(token, …)`; el error del cierre
  ahora dice el motivo. `pos.js` y `tomar-orden.js` mandan `empleado.token`.
- Rutas en `?v=2026-12-18b`.

Verificado: `node --check` de los tres scripts; `tomar-orden.html` en la vista previa, con una
sesión sembrada y sin escribir: carga los productos, `datos.*` llama a las dos `*_sesion`, sin
errores nuevos en consola.

Sin verificar: cobrar y cerrar una cuenta de verdad (escriben). **Hasta correr el script 03,
cobrar falla en este código.**

## 2026-12-18 — Paso 4 cerrado

El usuario corrió `03` y probó el cobro en la app. Comprobado en solo lectura: las dos
`*_sesion` con `EXECUTE` para `postgres` y `anon`; `sesion_con_alguno` solo para `postgres`.
El pago de la orden #122 (efectivo, $294.00, 18/12 20:32) quedó con el cajero de la sesión, en el
corte #7, y la orden cerrada.

No confirmado: el cierre de una cuenta ya pagada desde Nueva orden y el rechazo a un usuario sin
`cobro`. Datos de prueba: la orden #122 y su pago, y el corte #7 (sigue abierto); se borran con
la limpieza previa al despliegue.

## 2026-12-18 — Paso 5 escrito (Pedidos con token)

- `sql/04_fn_estado_preparacion.sql`: `cambiar_estado_preparacion_sesion(p_token, p_orden_id,
  p_estado)`, permiso `pedidos`. Bloquea la orden, exige que esté abierta y solo acepta el estado
  que sigue, con la misma regla de `modeloOrden.siguienteEstado`: en el local → servido → listo;
  los demás tipos → listo; listo y entregado no avanzan. Devuelve quién hizo el cambio.
- `datos.cambiarEstadoPreparacion(token, …)` llama a la RPC (antes, `UPDATE` directo con `anon`,
  que además daba por bueno un cambio que no tocaba ninguna fila). `pedidos.js` manda
  `empleado.token`; el error dice el motivo.
- En `03_pasos.md` el paso se llamaba "Cocina con token": es la pantalla Pedidos.
- Rutas en `?v=2026-12-18c`.

Verificado: `node --check` de `datos.js` y `pedidos.js`; `pedidos.html` en la vista previa, con
una sesión sembrada y sin presionar botones: carga los scripts nuevos, pinta las órdenes y
`datos.*` llama a la RPC nueva, sin errores nuevos en consola.

Sin verificar: avanzar un pedido de verdad (escribe). **Hasta correr el script 04, los botones
de Pedidos fallan en este código.**

## 2026-12-18 — Paso 5 cerrado

El usuario corrió `04` y avanzó un pedido en Pedidos. Comprobado en solo lectura:
`cambiar_estado_preparacion_sesion` es `SECURITY DEFINER`, `search_path=public`, con `EXECUTE`
para `postgres` y `anon`, sin `authenticated`. `ordenes` no guarda cuándo cambió el estado, así
que la base no muestra cuál se avanzó; quedan abiertas la #71 (para llevar, `listo`) y la #126
(local, `pendiente`).

El usuario confirma que la base hace los rechazos (sin `pedidos`, o un estado que no es el que
sigue).

## 2026-12-18 — Paso 6 escrito (captura con token y precio en la base)

- `sql/05_fn_captura_con_token.sql`:
  - Públicas: `crear_orden_sesion(p_token, p_orden, p_paquetes)` (permiso `nueva_orden`) y
    `editar_orden_sesion(p_token, p_orden_id, p_cambios)` (`nueva_orden` o `cobro`). Cada una es
    **una sola transacción**: ya no existe la "orden incompleta" ni los "cambios incompletos".
  - Internas, sin `EXECUTE` para `anon`: `precio_renglon` (la regla de `gorditas.armarPrecio`:
    mínimo y máximo por grupo, combinada, parejas sin comisión), `insertar_renglon`,
    `agregar_paquetes` y `recalcular_totales_orden`.
  - La base pone el empleado (el de la sesión), el estado de preparación inicial, el
    `precio_unitario` de todo lo del catálogo, lo que lleva la gordita y los totales. El navegador
    manda qué se pidió (`producto_id`, cantidad, `seleccion`); solo el producto rápido lleva precio.
  - Reglas que antes solo cuidaba la pantalla y ahora cuida la base: lo cobrado no se toca; en una
    orden servida solo se agrega o se suma; cantidad entera de 1 a 999; producto o guiso inactivo
    se rechaza.
- `datos.js`: `crearOrden(token, orden, paquetes)` y `editarOrden(token, ordenId, cambios)`; para el
  cobro, `agregarRenglon`, `cambiarCantidadItem`, `eliminarItem`, `crearPaquete` y
  `descartarPaquete` con token y orden, todos sobre `editar_orden_sesion`. Se quitaron
  `actualizarTotalesOrden`, `actualizarOrden`, `agregarItem(s)`, `agregarItemConModificadores` y
  `eliminarPaquete`: `datos.js` ya no escribe directo en ninguna tabla.
- `tomar-orden.js`: alta y edición en una llamada; si falla, el carrito o los cambios se quedan en
  pantalla para volver a intentar. `pos.js`: cada cambio con token; ya no escribe los totales al
  abrir una cuenta.
- Rutas en `?v=2026-12-18d`.

Verificado: `node --check` de los tres scripts; `tomar-orden.html` en la vista previa, con una
sesión sembrada y sin guardar: el carrito (un producto ×2, una gordita de queso, un producto rápido)
se convierte en lo que espera `crear_orden_sesion`, con la `seleccion` de la gordita y sin precio
salvo el del producto rápido; sin errores nuevos en consola.

Sin verificar: guardar, editar y cobrar de verdad (escriben). **Hasta correr el script 05, Nueva
orden y los cambios en Cobro fallan en este código.** Después de correrlo, la verificación 2 del
script compara el precio de la base con los casos de `reglas-negocio.md`.

## 2026-12-18 — Script 05 ejecutado; precios comprobados

El usuario corrió `05`. Comprobado en solo lectura:

- Las seis funciones son `SECURITY DEFINER` con `search_path=public`. Las cuatro internas, solo
  `postgres`; `crear_orden_sesion` y `editar_orden_sesion`, `postgres` y `anon`.
- `precio_renglon` da lo esperado en los 11 casos de `reglas-negocio.md` (pura de maíz $14, de
  harina $15, puro queso y puro requesón $16, queso con pico de gallo $18, papa con queso $14,
  combinada chicharrón y queso $16, pareja rajas + frijoles rojos $14 en cualquier orden, pareja +
  tercer guiso $16, tres guisos de harina $17) y en dos bebidas ($25, su `precio_venta`).
- Rechaza sin tortilla ("Elige tortilla"), con cuatro guisos ("Máximo 3 de guiso") y guisos en una
  bebida ("El producto Agua Jamaica no lleva esas opciones").

Falta: probar en la app crear, editar y cobrar (escriben).

## 2026-12-18 — Paso 6 cerrado

El usuario probó en la app crear, editar y cobrar. Comprobado en solo lectura con la orden #127
(para llevar, 18/12 22:19, capturada por Don Patron Everesth, el de la sesión):

- 3 paquetes, 9 renglones; subtotal y total $295.00, igual a la suma de los renglones.
- Precios puestos por la base: combinada chicharrón y queso $16 (con su renglón "Combinada +2");
  pareja rajas + frijoles con queso $14 ×2; huevo rojo, huevo verde y chicharrón $14; discada de
  harina $15; refrescos $17 y $27 y vino $150, su `precio_venta`.
- Cobrada con tarjeta, $295.00, en el corte abierto; la orden quedó cerrada y entregada.

No se puede ver en la base (no guarda historial de cambios): qué se editó, sumó, restó o descartó
antes del cobro. En la orden final no hay producto rápido; el usuario lo probó aparte y funciona.

Datos de prueba: la orden #127 y su pago; se borran con la limpieza previa al despliegue.

## 2026-12-18 — Paso 7 escrito (retirar lo viejo)

Antes, en solo lectura: a `anon` le quedaban `INSERT`, `UPDATE` (y `DELETE` salvo en `ordenes`) en
`ordenes`, `orden_paquetes`, `orden_items` y `orden_item_modificadores`, con 11 políticas de
escritura abiertas (`true`); `USAGE` en `ordenes_folio_seq`, y `EXECUTE` en `abrir_caja`,
`registrar_movimiento_caja`, `cerrar_caja`, `cobrar_items_pagos` y `cerrar_orden_pagada`. El
código ya no usa ninguna: `js/` no tiene `insert`/`update`/`delete` contra la base y solo llama
RPC con token (más `iniciar_sesion`, `cerrar_sesion` y `nombres_empleados`).

- `sql/06_rls_retirar_escritura_directa.sql`: borra las 11 políticas de escritura, quita los
  `GRANT` de escritura de esas cuatro tablas y el uso de la secuencia a `anon` y `authenticated`,
  y quita `EXECUTE` de las cinco funciones viejas. Las `*_sesion` las siguen llamando por dentro.
- `sql/99_rollback_retirar_escritura_directa.sql`: lo devuelve todo como estaba.
- **Orden de ejecución:** primero desplegar la app con `?v=2026-12-18d` en todos los equipos;
  después el script. Un navegador con el código anterior deja de capturar, cobrar y operar la caja.

## 2026-12-18 — Paso 7 cerrado

El usuario corrió `06`; el sistema hoy solo corre en su computadora (abierto como `file:///`), así
que no había otros equipos con código viejo. Comprobado en solo lectura: ningún `GRANT` de
escritura de `anon` o `authenticated` en tablas de `public`; ninguna política que no sea de
`SELECT`; `ordenes_folio_seq` sin `anon`; las cinco funciones viejas solo con `postgres`.

## 2026-12-18 — Paso 8: plan cerrado

- Deuda 019 cerrada (con su tabla de "ahora"); 014 y 004 ya lo estaban.
- `esquema-bd.md`: escritura de órdenes por RPC, `precio_unitario` puesto por la base, tabla de
  funciones al 2026-12-18 (las `*_sesion`, las internas y las viejas sin `anon`).
- `reglas-negocio.md`: el precio que se guarda lo calcula la base; el cobro es
  `cobrar_items_pagos_sesion`.
- `mapa-sistema.md`: ya no dice que las operaciones del día van sin token.
- Skill `supabase-cuquis`: `anon` no escribe directo; patrón `*_sesion` y `sesion_con_alguno`;
  `precio_renglon` se puede llamar para comprobar precios; la regla de precio y la de estados
  viven en dos lugares; `ordenes` no guarda historial.
- `MEMORY.md` y `decisiones.md`: propuestas en el chat, sin aplicar.

## Estado BD

| Script | Estado |
|---|---|
| `sql/01_rls_quitar_privilegios_de_mas.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_privilegios_de_mas.sql` | escrito; solo si hay que deshacer |
| `sql/02_fn_caja_con_token.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_caja_con_token.sql` | escrito; solo si hay que deshacer |
| `sql/03_fn_cobro_con_token.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_cobro_con_token.sql` | escrito; solo si hay que deshacer |
| `sql/04_fn_estado_preparacion.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_estado_preparacion.sql` | escrito; solo si hay que deshacer |
| `sql/05_fn_captura_con_token.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_captura_con_token.sql` | escrito; solo si hay que deshacer |
| `sql/06_rls_retirar_escritura_directa.sql` | ejecutado por el usuario; comprobado el 2026-12-18 |
| `sql/99_rollback_retirar_escritura_directa.sql` | escrito; solo si hay que deshacer |
