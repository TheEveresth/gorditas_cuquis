# 021 — Permisos de la base

**Estado:** cerrado el 2026-12-18 · Abierto el 2026-12-13

## Qué se busca

Que la base, y no solo la pantalla, decida quién puede hacer cada cosa, antes de construir
reportes, proveedores y nómina (decidido por el usuario el 2026-12-13). Cierra tres deudas:

| Deuda | Qué queda cerrado |
|---|---|
| [014](../../003_deuda/014_PrivilegiosDeMasAnon.md) | `anon` y `authenticated` sin `TRUNCATE`, `TRIGGER`, `REFERENCES` ni `MAINTAIN`, tampoco en las tablas nuevas |
| [004](../../003_deuda/004_TablasSinPoliticas.md) | las tablas sin políticas quedan cerradas por diseño: sin política y sin `GRANT` para `anon` |
| [019](../../003_deuda/019_OperacionesSinToken.md) | tomar órdenes, cobrar, cocina y caja reciben el token de la sesión; el autor sale de la sesión, no del navegador |

En palabras del negocio: que "quién cobró", "quién hizo el corte" y "quién tomó la orden" sean
ciertos, y que con la llave pública nadie pueda meter, cambiar o borrar una orden sin sesión.

## Qué se encontró (2026-12-13, solo lectura)

- Todas las tablas de `public` son de `postgres`; no hay disparadores en tablas. `anon` tiene
  `Dxtm` en todas (por `pg_default_acl` de `postgres`) y `UPDATE` en las tres secuencias.
- 22 tablas con RLS y sin políticas (no 16): las 16 de módulos sin estrenar más las de sesión,
  usuarios y bitácora, cerradas a propósito por el plan 018. En ninguna tiene `anon` `SELECT` ni
  escritura: lo único que le queda es `Dxtm`, que quita el script 01.
- `ordenes.folio` es `identity`: insertar una orden no necesita permiso sobre la secuencia.
- Escriben directo en tablas: `tomar-orden.js`, `pos.js` (órdenes, paquetes, renglones,
  modificadores, totales) y `pedidos.js` (estado de preparación). Con `p_empleado_id` del
  navegador: `cobrar_items_pagos`, `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja`.
  Sin autor ni permiso: `cerrar_orden_pagada`.
- **El precio de cada renglón lo manda el navegador** (`orden_items.precio_unitario`) y
  `cobrar_items_pagos` cobra eso. Con la llave pública se puede agregar un renglón a $0. El
  monto ya se calcula en la base al cobrar; el precio unitario, todavía no.

## Qué no entra

- Las tablas de nómina, gastos, inventario y proveedores: cada módulo abre las suyas con su
  política y su RPC cuando tenga pantalla.
- Los privilegios por defecto de `supabase_admin`: son de Supabase y no se tocan.
- Cambiar cómo se ve o se usa una pantalla: el cambio es por debajo.
