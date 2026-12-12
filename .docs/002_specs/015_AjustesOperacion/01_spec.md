# 015 — Ajustes de operación tras el rediseño

Pedido por el usuario el 2026-12-12, después de usar el sistema rediseñado. Decisiones tomadas en
el chat el mismo día.

## Qué se quiere

1. **Tarjeta de gordita más legible.** En el catálogo, solo el nombre del guiso y más grande
   ("Rajas", no "Gordita de rajas").
2. **Datos del cliente válidos.** El nombre solo acepta letras (con acentos y ñ) y espacios. El
   teléfono solo números, máximo 10, y sigue siendo opcional.
3. **Descartar un paquete** creado por accidente o cancelado por el cliente: en la captura y en el
   cobro. En el cobro, nunca un paquete con algo ya pagado.
4. **Subcategorías de Bebidas**: Jugos, Aguas, Refrescos y Especiales, como filtro dentro de
   Bebidas. Fuzetea y Powerade van en Especiales (luego se podrán mover desde la pantalla de
   productos, que todavía no existe).
5. **Imprimir sin configurar nada**: que la comanda salga directo a la térmica, sin el diálogo
   de impresión.
6. **Vista previa al imprimir la primera vez**, igual que en la reimpresión.
7. **Ticket de venta al cobrar**, distinto de la comanda: logo, teléfono y dirección del
   negocio, lo cobrado y, al final, "¡Gracias por su preferencia!" más llamativo.
8. **Estados de las órdenes de mesa**: Por preparar → Comiendo → Listo para cobrar → (al cobrar)
   Entregada. Para llevar sigue igual: En preparación → Lista.
9. **Pedidos desplegables**: el detalle se ve al abrir la tarjeta.
10. **Quitar "Para llevar"** del menú y la pantalla: Nueva orden hace lo mismo (y pide el nombre).
11. **Quitar transferencia** como método de pago. Los pagos históricos por transferencia se
    conservan.
12. **Historial de pedidos**: todos, sin importar estado, con filtros combinables por número de
    orden, nombre, teléfono, rango de fechas y estado.

## Lo que no entra

Factura o ticket fiscal, guardar lo recibido en efectivo (deuda 008), KDS, pantalla de
administración de productos.
