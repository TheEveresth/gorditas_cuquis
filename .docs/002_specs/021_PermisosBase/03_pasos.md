# 021 — Pasos

## Paso 1 — Quitar a `anon` los privilegios que no usa (deuda 014)

Archivos: `sql/01_rls_quitar_privilegios_de_mas.sql`
Criterio de aceptación: con el script corrido, ninguna tabla de `public` muestra `D`, `x`, `t` ni
`m` para `anon` o `authenticated`; las secuencias no muestran `w`; el `pg_default_acl` de
`postgres` para tablas no les da nada. Tomar una orden, cobrarla y abrir la caja siguen
funcionando (lo prueba el usuario en la app).
Pendiente de ejecutar: `sql/01_rls_quitar_privilegios_de_mas.sql`

## Paso 2 — Cerrar la deuda 004

Archivos: `.docs/003_deuda/004_TablasSinPoliticas.md`, `.docs/001_arquitectura/decisiones.md`
(propuesta), skill `supabase-cuquis`.
Criterio de aceptación: tras el paso 1, la consulta de la skill (tablas con RLS y sin
políticas) devuelve solo tablas en las que `anon` no tiene ningún privilegio. Se anota como
decisión que "RLS sin política y sin `GRANT`" es el estado cerrado a propósito.

## Paso 3 — Caja con token

Archivos: `sql/02_fn_caja_con_token.sql`, `js/core/datos.js`, `js/pantallas/caja.js`, `pos.js`
Criterio de aceptación: abrir, meter o sacar efectivo y hacer el corte guardan como autor al
dueño de la sesión; con un usuario sin `caja_corte` la base responde "no tiene el permiso".
Hecho el 2026-12-18 (script 02 corrido).

## Paso 4 — Cobro y cierre con token

Archivos: `sql/03_fn_cobro_con_token.sql`, `js/core/datos.js`, `js/pantallas/pos.js`,
`tomar-orden.js`
Criterio de aceptación: un cobro guarda como cajero al dueño de la sesión; sin `cobro`, falla en
la base.
Hecho el 2026-12-18 (script 03 corrido).

## Paso 5 — Pedidos con token

Archivos: `sql/04_fn_estado_preparacion.sql`, `js/core/datos.js`, `js/pantallas/pedidos.js`
Criterio de aceptación: avanzar un pedido funciona con `pedidos` y falla sin él; la base solo
acepta el estado que sigue (`modeloOrden.siguienteEstado`).

## Paso 6 — Captura con token y precio calculado en la base

Archivos: `sql/05_fn_captura_con_token.sql`, `js/core/datos.js`, `js/pantallas/tomar-orden.js`,
`pos.js`
Criterio de aceptación: crear una orden, agregar productos y gorditas, cambiar cantidades y
borrar renglones funciona igual que hoy; el `precio_unitario` y los totales los pone la base y
coinciden con lo que pinta `gordita.js` en los casos de `reglas-negocio.md` (pura, combinada,
pareja sin comisión, pareja + tercer guiso, harina, pico de gallo).

## Paso 7 — Retirar lo viejo

Archivos: `sql/06_rls_retirar_escritura_directa.sql`
Criterio de aceptación: `anon` solo tiene `SELECT` en `ordenes`, `orden_paquetes`, `orden_items`
y `orden_item_modificadores`, sin políticas de escritura; las versiones con `p_empleado_id` ya no
tienen `EXECUTE` para `anon`. Toda la operación del día probada de punta a punta.

## Paso 8 — Cerrar

Deudas 014 y 019 cerradas; `esquema-bd.md`, skill `supabase-cuquis` y `MEMORY.md` (propuesta)
al día.
