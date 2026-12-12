# Reglas de negocio

Cómo cobra Gorditas Cuquis. Cada regla dice si **ya está en el sistema** o si todavía vive en el
Excel. Una regla nueva que el usuario diga en el chat se agrega aquí, no se deja solo en el
código.

## Lo que ya está en el sistema

### Paquetes
Una cuenta (`ordenes`) se divide en **paquetes** (`orden_paquetes`), y cada renglón
(`orden_items`) pertenece a uno. Un paquete es lo que va junto: lo de una persona en la mesa, o
una entrega del pedido para llevar. Sirve para dos cosas: que la cocina sepa qué va junto y que
se pueda cobrar por separado.

### Cobro parcial
Se cobran **renglones, no cuentas**. Cada renglón tiene su bandera `pagado`; la cuenta se cierra
sola cuando ya no queda ninguno pendiente. Por eso el cobro es una transacción en la base
(`cobrar_items`) y no dos llamadas desde el navegador.

### Lo que se cobra
El monto de un cobro es la suma de `cantidad * precio_unitario` de los renglones seleccionados
que **no** estaban pagados, calculada por la base. Lo recibido en efectivo y el cambio se
muestran en pantalla y **no se guardan** en ningún lado.

### Local y para llevar
`tipo = 'local'` lleva mesa; `tipo = 'para_llevar'` no (`mesa_id` nulo) y puede traer nombre y
teléfono del cliente y una `fecha_programada`.

### Producto rápido
Algo que no está en el catálogo se cobra como renglón con `nombre_personalizado` y precio
escrito a mano, sin `producto_id`. Es la válvula de escape mientras el catálogo esté incompleto.

### Precio de empleado
`productos.precio_empleado` existe y es menor que `precio_venta`, pero **ninguna pantalla lo
usa todavía**: el consumo del personal (`consumos_empleado`) no está implementado.

### Precio de la gordita
En el sistema desde el **2026-12-12** (plan [013](../002_specs/013_PrecioGordita/)). Las reglas
salen del Excel (`SistemaCuquis_Fase1.xlsm`) y se confirmaron con el dueño el 2026-11-22 y el
2026-12-11.

La gordita es **un** producto (`Gordita`, $14) con tres grupos de modificadores: `tortilla`
(exactamente una), `guiso` (de uno a tres) y `extra` (opcionales). El precio lo arma
**`js/core/gordita.js`**, en un solo lugar, con lo que dice el catálogo; el cajero no marca
comisiones. Se guarda ya sumado en `orden_items.precio_unitario`, y lo que llevó, con lo que se
cobró por cada cosa, en `orden_item_modificadores`.

| Regla | Detalle | Dónde vive |
|---|---|---|
| Precio base | $14 con tortilla de **maíz** | `productos.precio_venta` |
| Tortilla de harina | **+$1**, y **solo** en la gordita | `modificadores.precio_delta` |
| Comisión del queso y del requesón | **+$2**, únicamente cuando la gordita es de **puro** queso o de **puro** requesón | `precio_delta` del guiso; aplica solo si es el único |
| Gordita combinada | dos o tres guisos: **+$2 una sola vez**, en lugar de las comisiones. Una combinada de chicharrón y queso paga el recargo, **no** la comisión del queso | `modificador_grupos.precio_combinada` |
| Parejas sin comisión | seis parejas de la hoja `EXCEPCIONES`, pedidas **juntas y solas**, cuestan el precio base, sin recargo: Rajas + Frijoles Rojos = **$14**. Con un tercer guiso ya es combinada (supuesto **sin confirmar** con el dueño) | `modificador_excepciones` |
| Guiso con el queso en el nombre | "Papa con Queso", "Frijoles con Queso" son **un** guiso y no cobran comisión | `precio_delta` 0 |
| Pedir el guiso solo | "rajas solas" se cobra igual; quitar el queso **no** baja el precio. Va como nota para cocina | nota del renglón |
| Pico de gallo | extra, **+$2**, se suma siempre | grupo `extra` |
| Máximo de guisos | **tres** | `modificador_grupos.maximo` |

Ejemplos, con tortilla de maíz: rajas sola **$14**; rajas con queso **$14**; rajas con frijoles
rojos **$14**; de puro queso **$16**; chicharrón y queso **$16**; frijoles, huevo y chicharrón
**$16**; los mismos tres de harina **$17**; puro queso con pico de gallo **$18**.

Para cambiar un precio o dar de alta un guiso hoy hace falta un script: la pantalla de
catálogos todavía no existe.

### Descuento al personal — **todavía no**
**−$2** sobre el precio resultante. El modelo lo soporta (un modificador con `precio_delta`
negativo), pero quién lo autoriza y cómo se registra es el módulo `consumos_empleado`, sin
pantalla.

### Editar un pedido abierto (2026-12-12, plan 015)
El cliente puede agregar productos a un pedido ya guardado. Lo **cobrado** no se resta ni se
quita, y en un pedido ya **servido** (o listo para entregar o cobrar) nada de lo que ya estaba
se resta: solo se agrega. Lo agregado sale en una comanda propia ("AGREGADO A LA ORDEN") y el
pedido vuelve a "por preparar". Vive en `tomar-orden.js` (edición) y `pos.js` (cobro).

## Cosas que el sistema todavía no sabe hacer

- **Corte de caja**: no existe. Y no se puede cuadrar el efectivo, porque lo recibido no se
  guarda (`.docs/003_deuda/008_EfectivoRecibidoNoSeGuarda.md`).
- **Gastos**: las tablas existen, vacías y sin políticas.
- **Nómina**: `empleados.sueldo_semanal` está, y las siete tablas de nómina también, vacías.
  Las reglas (incentivos, multas, préstamos) no están escritas en ningún lado más que en el
  Excel y en la cabeza del dueño: hay que levantarlas antes de programar.
- **Inventario y recetas**: igual, tablas sin estrenar.
- **Ticket de venta**: no existe en el POS web. Hay una impresora de 58 mm (`PV-IMP-58MM-SC`)
  con sus drivers y tres scripts de prueba en la carpeta vieja, y el Excel trae el formato de
  `TICKET`.
- **Comanda de cocina**: desde el 2026-12-12 se imprime con el diálogo de impresión del navegador
  (`js/core/comanda.js`), a mano, desde la orden ya guardada. No lleva precios. Las copias salen
  marcadas REIMPRESIÓN según un registro **de ese equipo**; imprimir no cambia preparación ni
  pago. Falta probarla en la impresora física y decidir cómo se avisan los cambios a una orden
  ya impresa (`.docs/REFACTOR_PROGRESS.md`).
