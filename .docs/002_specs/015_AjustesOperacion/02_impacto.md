# 015 — Impacto

Revisado en la base el 2026-12-12 (solo lectura).

## Lo que la base ya permite

- `orden_paquetes` y `orden_items`: `anon` tiene `DELETE` con política. Descartar un paquete del
  cobro no necesita script.
- `pagos_venta.metodo_pago`: el check admite `efectivo`, `tarjeta`, `transferencia`, `otro`. Hay
  1 pago histórico por transferencia; el check **no** se toca, solo la interfaz.
- `cobrar_items` devuelve `jsonb` con `total_cobrado`: alcanza para el ticket del momento.

## Lo que necesita script (lo ejecuta el usuario)

| Para | Cambio | Tipo |
|---|---|---|
| Estado "Comiendo" (8) | agregar `servido` al check de `ordenes.estado_preparacion` | `alter`, no destructivo |
| Subcategorías (4) | `categorias.padre_id uuid null -> categorias(id)`; 4 categorías hijas de Bebidas; reasignar las 23 bebidas | DDL aditivo + datos |
| Número de orden (12) | `ordenes.folio` consecutivo (identity), relleno por `created_at` en las existentes | DDL aditivo + datos |

Con `folio`, el número sale también en la comanda, el ticket y las listas (hoy son los 6
caracteres del uuid).

## Archivos

| Punto | Archivos |
|---|---|
| 1, 4 | `js/core/catalogo.js`, `css/02-componentes.css`, `js/core/datos.js` (4) |
| 2 | `tomar-orden.html`, `js/pantallas/tomar-orden.js` |
| 3 | `js/pantallas/tomar-orden.js`, `js/pantallas/pos.js`, `js/core/datos.js` |
| 5 | ninguno: configuración del navegador del equipo de caja (ver pasos) |
| 6, 7 | `js/core/comanda.js` (o un `js/core/ticket.js`), `js/pantallas/tomar-orden.js`, `js/pantallas/pos.js`, `img/` |
| 8 | `js/core/orden.js`, `js/pantallas/pedidos.js`, `js/core/datos.js` |
| 9 | `js/pantallas/pedidos.js`, `css/03-pantallas.css` |
| 10 | `para-llevar.html`, `js/pantallas/para-llevar.js` (se borran), `js/core/shell.js`, `dashboard.html`, docs |
| 11 | `pos.html`, `js/pantallas/dashboard.js` (sigue mostrando lo histórico) |
| 12 | `historial.html`, `js/pantallas/historial.js`, `js/core/datos.js`, `js/core/shell.js` |

## Deuda que roza

- 008: el ticket de un cobro solo puede llevar lo recibido y el cambio en el momento; una
  reimpresión posterior no los tiene.
- `pos.html` escribe el total al cargar (anotado en `REFACTOR_PROGRESS.md`).
