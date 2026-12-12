# 013 — Impacto

## El modelo que se eligió

**Producto base + modificadores, cada modificador con su propio precio.**

Cuatro tablas nuevas y una columna:

| Tabla | Para qué |
|---|---|
| `modificador_grupos` | `tortilla` (1 a 1) y `guiso` (1 a 3). Lleva `precio_combinada`: lo que suma el grupo si se eligen dos o más |
| `modificadores` | `maíz` +$0, `harina` +$1, `pico de gallo` +$2 (grupo `extra`), y un renglón por guiso con su `precio_delta` |
| `modificador_excepciones` | las seis parejas de guisos que, juntas y solas, no cobran nada |
| `orden_item_modificadores` | lo que ese renglón de la cuenta llevó, con el precio **copiado** |
| `productos.grupos_modificadores` | `{tortilla,guiso,extra}` en la gordita; **nulo en todo lo demás** |

### Cómo se arma el precio

```
precio_unitario = productos.precio_venta
                + tortilla.precio_delta
                + (un solo guiso          ? ese_guiso.precio_delta
                  : pareja en excepciones ? 0
                  :                         grupo_guiso.precio_combinada)
                + suma de los extras
```

"Pareja en excepciones" es exactamente dos guisos que forman una fila de
`modificador_excepciones`, en cualquier orden. Con tres guisos no se consulta.

Un `precio_combinada` mayor que cero significa, para la pantalla de captura: *cuando se eligen
dos o más de este grupo, cobra esto una vez **en lugar** de los deltas de cada uno.* Con `0` los
deltas se suman siempre, que es el caso de `tortilla`.

Esa columna y la tabla de parejas representan las reglas del dueño (2026-11-22 y 2026-12-11).
El único caso especial en el JavaScript es buscar la pareja cuando hay exactamente dos guisos:

| Lo que pide el negocio | Cómo lo hace el modelo |
|---|---|
| La comisión del queso solo si es de puro queso | el guiso `Queso` tiene `precio_delta` 2, y el delta solo aplica cuando es el único elegido |
| Combinada cobra +$2 una vez, no por guiso | `precio_combinada = 2` en el grupo, y reemplaza a los deltas |
| El mismo +$2 con dos guisos que con tres | se suma una vez, no por elemento |
| "Papa con Queso" no cobra comisión | es **un** guiso con `precio_delta` 0 |
| Rajas + Frijoles Rojos cuesta $14 | la pareja está en `modificador_excepciones`: ni deltas ni `precio_combinada` |

Cuatro decisiones que vale la pena dejar escritas:

1. **Las excepciones sí llevan tabla** (cambió el 2026-12-11). El 2026-11-21 se decidió que un
   guiso exceptuado era un `0`, pero la hoja `EXCEPCIONES` habla de **parejas**: Rajas sola
   cuesta $14, pero Rajas + Frijoles Rojos sin la excepción sería combinada ($16), y el dueño
   confirmó que es $14. Eso no cabe en una columna del guiso.
2. **La combinada es del grupo, no del guiso.** Es lo que corrigió el dueño el 2026-11-22: el
   recargo se cobra por *combinar*, así que vive en `modificador_grupos` y no en cada
   modificador. El primer borrador de este plan lo tenía como comisiones que se suman, y con eso
   una combinada de tres guisos habría costado $6 de más en vez de $2.
3. **El precio se copia al cobrar, no se referencia.** `orden_item_modificadores` guarda `nombre`
   y `precio_delta` tal como estaban, igual que `orden_items.precio_unitario`. Si mañana el queso
   sube a $3, las cuentas de ayer no cambian.
4. **El recargo de combinada se guarda como un renglón más**, con `nombre = 'Combinada'`,
   `precio_delta = 2` y `modificador_id` nulo —para eso se dejó nulable esa columna. Así queda
   esta invariante, que es la que hay que comprobar en el paso 5:

   > `precio_unitario` = `productos.precio_venta` + la suma de los `precio_delta` de
   > `orden_item_modificadores` de ese renglón.

   Vale en los dos casos, con guiso solo y con combinada, y hace que el ticket pueda explicar el
   precio sin recalcular nada.

### Lo que NO cambia, y es lo importante

`orden_items.precio_unitario` sigue guardando el **precio final del renglón**, ya con los
modificadores sumados. Por eso:

- **`cobrar_items` no se toca.** Sigue sumando `cantidad * precio_unitario` y la base sigue
  calculando el monto. El cobro, que se probó de punta a punta el 2026-11-21, no se vuelve a
  poner en riesgo.
- `pagos_venta`, el cierre de la cuenta y el cobro parcial siguen igual.
- El dashboard y el corte de caja futuro tampoco se enteran.

El modificador es **detalle**, no es dinero aparte.

### Alternativas que se descartaron

- **Un precio por combinación** (una fila por gordita × tortilla × guiso): 16 guisos × 2
  tortillas son 32 filas solo de gorditas, y cada guiso nuevo obliga a generarlas otra vez.
- **Calcularlo en el navegador** a partir de reglas en JavaScript: va contra la regla del
  proyecto de que el dinero lo calcula la base, y deja el precio en ocho archivos.
- **Excepciones como `0` en el guiso**, que fue lo primero que se eligió: no representa
  parejas. Ver el punto 1.

## Archivos que toca

| Archivo | Qué |
|---|---|
| `js/core/datos.js` | leer grupos y modificadores; guardar los del renglón |
| `js/core/gordita.js` | **nuevo** (paso 7): precio y panel de la gordita, compartidos por `tomar-orden` y `pos` |
| `js/pantallas/tomar-orden.js` | elegir tortilla y guisos, armar y mostrar el precio |
| `tomar-orden.html` | el selector de modificadores |
| `css/03-pantallas.css` | estilos de ese selector |
| `js/pantallas/pos.js` | mostrar en cada renglón lo que lleva |
| `js/pantallas/pedidos.js` | la comanda de cocina tiene que decir el guiso |
| `.docs/001_arquitectura/esquema-bd.md` | las tablas nuevas |
| `.docs/001_arquitectura/reglas-negocio.md` | las reglas pasan de "sigue en el Excel" a "ya está en el sistema" |

## Base de datos

Tablas nuevas: `modificador_grupos`, `modificadores`, `modificador_excepciones`,
`orden_item_modificadores`.
Columna nueva: `productos.grupos_modificadores text[]` (aditiva, nula, no rompe nada).

Las cuatro nacen con RLS prendido, porque el disparador `ensure_rls` lo hace solo (ver plan 009).
Eso significa que **sin política y sin `GRANT` no se pueden ni leer**: los scripts `01` y `02`
van juntos o la pantalla responde `42501`.

Permisos que se piden, copiando lo que ya tienen las tablas equivalentes:

- `modificador_grupos`, `modificadores` y `modificador_excepciones`: **solo `select`** para `anon`, como `productos` y
  `categorias`. Dar de alta un guiso será la pantalla de administración, con su propio script.
- `orden_item_modificadores`: `select`, `insert`, `update`, `delete`, como `orden_items`.

Nada de esto necesita una RPC nueva: no hay dato sensible y no hay operación que deba ser
atómica. La que sí lo era, el cobro, ya existe.

## Deuda que roza

| Deuda | Qué le pasa |
|---|---|
| [002](../../003_deuda/002_ReglasPrecioGordita.md) — las reglas no se pueden representar | **se cierra** con este plan |
| [001](../../003_deuda/001_CatalogoNoCargado.md) — el catálogo no está cargado | se cierra en el paso 4, si llega el export del Excel |
| [004](../../003_deuda/004_TablasSinPoliticas.md) — tablas con RLS y sin políticas | no empeora: las cuatro tablas nuevas nacen con política y `GRANT` |
| [012](../../003_deuda/012_TotalCuentaIncluyeLoPagado.md) — "Total cuenta" suma lo pagado | sin relación, pero se toca `pos.js`: conviene arreglarla en el mismo paso 6 |

## Riesgo

Medio, y está concentrado en `tomar-orden.js` (498 líneas) y `pos.js` (713). El cobro no se
toca, así que lo peor que puede pasar es capturar mal un renglón, no cobrar mal una cuenta.
