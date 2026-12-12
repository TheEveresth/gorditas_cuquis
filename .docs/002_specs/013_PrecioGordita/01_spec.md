# 013 — Precio de la gordita y catálogo real

**Estado:** cerrado · Abierto el 2026-11-21 · Cerrado el 2026-12-12

## Qué se busca

Que el POS cobre la gordita al precio que de verdad cuesta, sin que el cajero lo saque de
memoria. Hoy el sistema solo sabe de un precio plano por producto, así que una gordita de harina
con queso y requesón no se puede capturar: o se cobra mal, o se mete como "producto rápido" con
el precio escrito a mano.

Mientras eso siga así el POS no puede ser el único sistema del negocio, y el catálogo real
(≈45 productos y 16 guisos) no se puede cargar.

## Cómo cobra el negocio

De `.docs/001_arquitectura/reglas-negocio.md`, hoja `MODIFICADORES` y `EXCEPCIONES` del Excel:

| Regla | Detalle |
|---|---|
| Base de la gordita | **$14** con tortilla de maíz |
| Tortilla de harina | **+$1** sobre la base |
| Comisión del queso y del requesón | **+$2**, y solo cuando la gordita es **de puro queso** o **de puro requesón** |
| Gordita combinada | dos o tres guisos: **+$2 una sola vez**, por combinar. No por cada guiso |
| El queso que viene en el nombre | "Papa con Queso", "Frijoles con Queso" son **un** guiso y **no** cobran comisión: el queso ya va de ley |
| Parejas sin comisión | seis parejas de la hoja `EXCEPCIONES`, pedidas **juntas y solas**, quedan al precio base: ni comisión ni recargo de combinada |
| Extra | **Pico de gallo +$2**, opcional, se suma siempre |
| Pedir el guiso solo | "rajas solas" se cobra como gordita normal. Quitar el queso **no** baja el precio |
| Descuento al personal | **−$2** sobre el precio resultante |

La comisión y el recargo **no se juntan**: una combinada de chicharrón y queso paga el recargo de
combinada, no la comisión del queso.

Casos que tienen que cuadrar, todos con tortilla de maíz:

| Lo que piden | Precio | De dónde sale |
|---|---|---|
| Gordita de rajas con queso | **$14** | Rajas + Queso es pareja sin comisión |
| Gordita de rajas con frijoles rojos | **$14** | pareja sin comisión: tampoco paga combinada |
| Gordita de rajas solas | **$14** | quitarle el queso no cambia el precio |
| Gordita de puro queso | **$16** | `14 + 2` de comisión del queso |
| Gordita de chicharrón y queso | **$16** | `14 + 2` de combinada; la comisión del queso **no** se suma |
| Gordita de frijoles, huevo y chicharrón | **$16** | `14 + 2`; el recargo es el mismo con tres guisos |
| La misma, de harina | **$17** | `14 + 1 + 2` |
| Rajas, frijoles rojos y chicharrón | **$16** | con tres guisos la pareja ya no aplica: combinada |
| Puro queso con pico de gallo | **$18** | `14 + 2 + 2` |

### Confirmado con el dueño el 2026-11-22

- **Una gordita puede llevar hasta tres guisos.** Con dos o más es *combinada* y cobra **+$2 una
  sola vez**, no $2 por guiso.
- **La comisión del queso y del requesón solo aplica cuando son el guiso completo.** Combinados
  con otro guiso, se paga el recargo de combinada y nada más.
- **Un guiso cuyo nombre ya incluye el queso no cobra comisión**, y pedirlo sin queso tampoco la
  quita del precio.
- **El +$1 de la harina es solo de la gordita**, no de todo lo que lleve tortilla.

### Confirmado el 2026-12-11

- **Las parejas de `EXCEPCIONES` se respetan**: pedidas juntas y solas, la gordita cuesta el
  precio base. Rajas + Frijoles Rojos = **$14**, sin recargo de combinada. Son seis: Papa con
  Queso + Queso, Frijoles con Queso + Queso, Frijoles Rojos + Queso, Rajas + Queso, Rajas +
  Frijoles con Queso y Rajas + Frijoles Rojos.
- **El pico de gallo (+$2) se siembra** como modificador del grupo `extra`.
- Supuesto **sin confirmar**: con un tercer guiso la pareja deja de aplicar y es combinada ($16).
- **Ningún otro producto del catálogo tiene opciones que cambien el precio.** Los ≈45 restantes
  se cobran con su precio plano, como hoy.

## Qué cambia para quien usa el POS

- La gordita se captura **empezando por el guiso**: un botón por guiso ("Gordita de rajas") y,
  dentro, un botón **Combinar** para agregar el segundo o el tercero. Maíz viene marcado.
- Al capturar una gordita, el POS pide la tortilla y el guiso o los guisos, y **muestra el
  precio ya armado** antes de agregar el renglón.
- La cocina ve los guisos en la comanda. Hoy solo vería "Gordita", que no le sirve.
- El ticket y la pantalla de cobro muestran el renglón con lo que lleva.
- **El cajero no marca la comisión**: no hay casilla de "aplicar comisión". Rajas + Frijoles
  Rojos sale en $14 y Rajas + Requesón en $16 sin que nadie decida nada.
- **El POS decide solo si es combinada.** Al elegir el segundo guiso aparece el +$2; el cajero no
  tiene que acordarse.
- Un guiso que no cobra comisión no suma nada, y eso lo decide el catálogo, no el cajero.
- "Rajas solas" se captura como el guiso de siempre, con una nota para la cocina. El precio no
  cambia, así que no hay nada que calcular.

## Qué no entra

- **Descuento al personal.** La regla queda representable, pero quién lo autoriza y cómo se
  registra es el módulo `consumos_empleado`, que es su propio plan.
- **Pantalla de administración del catálogo.** Este plan carga el catálogo con un script; darle
  de alta un guiso desde el navegador es el plan siguiente.
- **Impresión del ticket y de la comanda.**
- **Inventario y recetas**, aunque `recetas` vaya a colgar del modelo que aquí se decida.

## De dónde sale el catálogo

`SistemaCuquis_Fase1.xlsm`, en la carpeta `GORDITAS CUQUIS` del escritorio del usuario. Leído el
2026-12-11:

- `CATALOGO`: 41 productos de precio plano (23 bebidas, 9 postres, 8 conservas, 1 servicio);
- `GUISOS`: 16 guisos; solo Queso y Requesón con comisión de $2;
- `MODIFICADORES`: Maíz, Harina y Pico de gallo;
- `EXCEPCIONES`: las seis parejas sin comisión.

El usuario lo está revisando antes de escribir el paso 4.
