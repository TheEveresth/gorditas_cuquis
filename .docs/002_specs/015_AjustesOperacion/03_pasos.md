# 015 — Pasos

Los scripts de `sql/` **los ejecuta el usuario**, no el agente.

---

## Paso 1 — Grupo A: ajustes de interfaz (puntos 1, 2, 3a, 6, 9, 10, 11) · **hecho el 2026-12-12**

Archivos: ver `02_impacto.md`.
Criterio de aceptación: en el navegador, con las escrituras bloqueadas:
- las gorditas del catálogo muestran solo el guiso;
- el nombre no acepta números ni signos; el teléfono no acepta letras ni más de 10 dígitos;
- en Nueva orden un paquete se descarta (con confirmación si tiene productos) y la orden sigue;
- al guardar, "Imprimir comanda" muestra la vista previa;
- las tarjetas de Pedidos abren y cierran su detalle;
- no existe `para-llevar.html` ni enlace a ella;
- el cobro solo ofrece Efectivo y Tarjeta.

## Paso 2 — Descartar un paquete en el cobro (3b) · **hecho el 2026-12-12**

Archivos: `js/pantallas/pos.js`, `js/core/datos.js`
Criterio: un paquete sin renglones pagados se descarta tras confirmar; uno con algo pagado no
ofrece la acción. Lo prueba el usuario en una cuenta de prueba (escribe en la base).

## Paso 3 — Impresión directa (5) · **probado por el usuario el 2026-12-12**

Sin código. En la PC de caja: Chrome o Edge (Opera GX no garantiza la opción), un acceso directo
con `--kiosk-printing`, la térmica como impresora predeterminada y papel de 58 mm en el driver.
Criterio: "Imprimir" saca el papel sin mostrar el diálogo. Lo prueba el usuario.

## Paso 4 — Ticket de venta (7) · **hecho el 2026-12-12**

Archivos: `js/core/ticket.js` (nuevo), `js/pantallas/pos.js`, `img/logo-ticket.png` (logo en
negro, generado de `img/logo.png`).
Criterio: al cobrar se ofrece imprimir; sale con logo, datos del negocio, renglones cobrados,
total, método, recibido y cambio (efectivo) y el cierre "¡Gracias por su preferencia!". Prueba
física del usuario.
Pendiente: que el usuario lo imprima en la térmica y confirme tamaño del logo y del cierre.

## Paso 5 — Script de base (4, 8, 12) · **ejecutado por el usuario el 2026-12-12**

Archivos (escritos el 2026-12-12):
- `sql/01_ddl_estado_servido.sql` — agrega `servido` al check.
- `sql/02_ddl_subcategorias_y_folio.sql` — columnas `categorias.padre_id` y `ordenes.folio`.
- `sql/03_data_folio_historico.sql` — numera las órdenes existentes por fecha de alta.
- `sql/04_ddl_folio_automatico.sql` — `folio` identity, único y no nulo.
- `sql/05_data_subcategorias_bebidas.sql` — **no correrlo todavía**: va junto con el paso 7.
- `sql/99_rollback_ajustes_operacion.sql`.

Del 01 al 04 se pueden correr ya, en orden: la app actual no se entera (el `folio` sale solo en
comanda y ticket en cuanto existe, por `modeloOrden.numero`).
Criterio: la consulta del final de cada script da lo que dice su encabezado.
Pendiente de ejecutar: todos.

## Paso 6 — Estados de mesa (8) · **hecho el 2026-12-12**

Archivos: `js/core/orden.js`, `js/pantallas/pedidos.js`, `js/core/datos.js`
Requiere: paso 5. Criterio: una orden de mesa pasa Por preparar → Comiendo → Listo para cobrar.

## Paso 7 — Subcategorías de Bebidas (4) · **hecho el 2026-12-12**

Archivos: `js/core/catalogo.js`, `js/core/datos.js`. Requiere: paso 5.

## Paso 8 — Historial (12) · **hecho el 2026-12-12**

Archivos: `historial.html`, `js/pantallas/historial.js`, `js/core/datos.js`, `js/core/shell.js`.
Requiere: paso 5 para buscar por número. Criterio: cada filtro solo y combinado devuelve lo mismo
que el `select` equivalente en la base.
