# 013 — Avance

| Fecha | Qué se hizo |
|---|---|
| 2026-11-21 | Plan escrito. Elegido el modelo de producto base + modificadores con precio propio. Escritos `01_ddl_modificadores.sql`, `02_rls_modificadores.sql`, `03_seed_grupos_y_tortilla.sql` y el rollback. **Sin ejecutar.** |
| 2026-11-22 | **Paso 1 cerrado**, en dos rondas. La primera salió de una lectura equivocada de `reglas-negocio.md`; el dueño corrigió y apareció el recargo por combinada. Agregada la columna `precio_combinada`, corregidos el seed, `01_spec.md`, `02_impacto.md`, los pasos 1, 3, 4, 5, 6 y 7, y los dos renglones falsos de `reglas-negocio.md`. Ningún script ejecutado. |
| 2026-12-11 | Localizado y leído `SistemaCuquis_Fase1.xlsm`. El usuario decidió **respetar la hoja `EXCEPCIONES`** (Rajas + Frijoles Rojos = $14, sin recargo) y **sembrar el pico de gallo**. Agregada la tabla `modificador_excepciones` a `01`, `02` y `99`; grupo `extra` y `Pico de gallo` en `03`. Ajustados `01_spec.md`, `02_impacto.md`, los pasos 3, 4 y 5 y `reglas-negocio.md`. El paso 4 espera a que el usuario revise el Excel. Ningún script ejecutado. |
| 2026-12-11 | **Pasos 2 y 3 cerrados.** El usuario ejecutó `01`, `02` y `03`; comprobado con consultas de solo lectura (ver Estado BD). |
| 2026-12-11 | Escritos `04_seed_catalogo.sql`, `05_data_desactivar_prueba.sql` y `99_rollback_catalogo.sql`. El `04` se cotejó contra el Excel con un script (41/16/6, sin diferencias) y las seis sentencias de escritura del `04` y el `05` pasaron por `EXPLAIN` sin errores; la base no cambió. **Sin ejecutar.** |
| 2026-12-11 | **Paso 4 cerrado.** El usuario ejecutó `04` y `05`; comprobado con consultas de solo lectura (ver Estado BD). Sigue el paso 5. |
| 2026-12-11 | **Paso 5, código.** `datos.js`: `catalogoModificadores()` y `agregarItemConModificadores()`. `tomar-orden`: un botón por guiso, panel con tortilla, Combinar (máx. 3), extras, nota y desglose; el precio lo arma `armarPrecioGordita()`. Probado sin escribir en la base: 13 casos de precio con el catálogo real y el panel en el navegador hasta el carrito. Falta que el usuario guarde una orden de prueba. |
| 2026-12-11 | **Paso 5 cerrado.** El usuario guardó la orden PRUEBA 013 (`288f28b9…`, para llevar, $76.00). Comprobado con `select`: 5 renglones y 17 modificadores, cada uno igual a la tabla de criterios, invariante en los cinco. Sigue abierta para los pasos 6 y 7. |
| 2026-12-11 | **Paso 6 cerrado.** `pos` y `pedidos` muestran lo que lleva cada renglón; `pos` muestra "Por cobrar" (deuda 012 cerrada) y ya no ofrece la `Gordita` en su rejilla. Verificado con PRUEBA 013 sin escribir en la base. |
| 2026-12-12 | Agregado el **paso 7**, agregar gorditas desde el cobro, a pedido del usuario. El cobro pasa a ser el 8 y el cierre el 9. |
| 2026-12-12 | **Paso 7, código.** El usuario decidió compartir la lógica: nuevo `js/core/gordita.js` (precio, botones y panel). `tomar-orden` lo usa para el carrito y `pos` para guardar la gordita directo en la cuenta; la `Gordita` vuelve a la rejilla del cobro. Probado sin escribir en la base. Falta la prueba del usuario con PRUEBA 013. |
| 2026-12-12 | **Paso 7 cerrado.** El usuario agregó desde el cobro la gordita de requesón de harina a PRUEBA 013: renglón de $17 con Harina 1 y Requesón 2, orden en $93.00, visible en `pedidos`. Comprobado con `select`. Sigue el paso 8, cobrarla. |
| 2026-12-12 | **Paso 8 cerrado.** El usuario cobró PRUEBA 013: un pago en efectivo de $93.00 = suma de los 6 renglones; orden cerrada. Comprobado con `select`. Sigue el paso 9, cerrar el plan. |
| 2026-12-12 | **Paso 9: plan cerrado.** Esquema, reglas de negocio y mapa al día; deudas 001 y 002 cerradas; índices y `MEMORY.md` actualizados. |

## Paso 1 — las reglas, y el error que hubo en medio (2026-11-22)

**Primera ronda.** Se preguntó si una gordita lleva uno o varios guisos, partiendo de que
`reglas-negocio.md` decía *"si el guiso lleva varias comisiones, se suman"*. La respuesta fue
"uno solo", y el plan se ajustó a eso: `maximo = 1` y las comisiones acumuladas dentro del guiso.

**La corrección del dueño.** Nunca han pedido queso y requesón en la misma gordita; de ahí venía
la confusión del ejemplo. Lo que sí pasa es que piden **chicharrón y queso**, **frijoles y huevo
rojo**, **rajas con requesón**. Eso es una **gordita combinada**, y cobra un extra por estar
combinada, no una comisión por guiso.

**Segunda ronda**, con las reglas ya claras:

| Pregunta | Respuesta |
|---|---|
| ¿Una combinada con queso paga también la comisión del queso? | **No.** Solo el recargo de combinada. La comisión del queso es para la gordita de *puro* queso |
| ¿El recargo es fijo o crece por guiso? | **Fijo, una sola vez** |
| ¿Cuánto? | **+$2** |
| ¿Cuántos guisos como máximo? | **Tres** |
| ¿El +$1 de la harina aplica a todo lo que lleve tortilla? | **No, solo a la gordita** |
| ¿Hay otros productos con opciones que cambien el precio? | **No.** Los ≈45 restantes se cobran con su precio plano |

Y dos reglas más que salieron de la corrección: un guiso cuyo **nombre ya incluye el queso**
("Papas con queso") es uno solo y no cobra comisión, y pedir **"rajas solas"** se sigue cobrando
como gordita normal.

**Qué se hizo con `reglas-negocio.md`.** Tenía dos renglones falsos —la comisión estándar por
guiso y las comisiones acumulables—, así que se corrigieron ahí mismo en vez de solo proponerlos:
dejar una regla de dinero equivocada en el archivo que es la fuente de verdad es peor que la
convención de proponer. La tabla nueva dice de dónde viene la corrección y con qué fecha.

## Decisiones

- 2026-11-21 — ~~**Las excepciones no llevan tabla.**~~ **Reemplazada el 2026-12-11**, ver abajo.
- 2026-11-21 — **`orden_items.precio_unitario` sigue guardando el precio final del renglón**, ya
  con los modificadores sumados, y `cobrar_items` no se toca. Por qué: el cobro se probó de punta
  a punta el 2026-11-21 y no hay razón para volver a ponerlo en riesgo. El modificador es
  detalle, no dinero aparte.
- 2026-11-21 — El precio y el nombre del modificador se **copian** al renglón de la cuenta. Por
  qué: si el queso sube de precio, las cuentas de ayer no pueden cambiar.
- 2026-11-21 — El descuento al personal (−$2) queda fuera del plan. El modelo lo soporta sin
  cambios (un modificador con `precio_delta` negativo), pero quién lo autoriza es el módulo
  `consumos_empleado`.
- 2026-11-22 — **El recargo de combinada vive en el grupo, no en el modificador**, como columna
  `modificador_grupos.precio_combinada`. Por qué: se cobra por *combinar*, una sola vez, y no por
  cada guiso. Con `precio_combinada > 0` la pantalla cobra ese monto **en lugar** de los
  `precio_delta` de los elegidos, y con `0` los suma siempre. Las cuatro reglas del dueño quedan
  en esa columna, sin casos especiales en el JavaScript.
- 2026-11-22 — **El recargo se guarda como un renglón más** de
  `orden_item_modificadores` (`nombre = 'Combinada'`, `modificador_id` nulo), y lo que se copia en
  `precio_delta` es **lo cobrado**, no lo que dice el catálogo: en una combinada el queso se
  guarda en 0. Por qué: así vale la invariante `precio_unitario = precio_venta + suma de los
  deltas del renglón`, y el ticket puede explicar el precio sin recalcularlo.

- 2026-12-11 — **Las excepciones sí llevan tabla: `modificador_excepciones`.** La hoja
  `EXCEPCIONES` son **parejas** de guisos, no guisos sueltos, y el usuario confirmó que Rajas +
  Frijoles Rojos cuesta $14, sin recargo de combinada. Un `0` en el guiso no lo representa:
  Rajas sola ya cuesta $14, lo que cambia es la pareja. La pareja aplica solo con **exactamente
  dos** guisos; con tres es combinada. Esto último es un supuesto **sin confirmar** con el dueño.
- 2026-12-11 — **La captura empieza por el guiso, con botón "Combinar", y la comisión es
  automática.** Idea del usuario: elegir "Gordita de rajas" y combinar desde ahí. Se toma, pero
  los botones por guiso son la misma `Gordita` con el guiso preelegido, no productos. Se
  descartó la casilla manual de "aplicar comisión": el precio dependería de quién cobra, no
  quedaría registro de quién la quitó, y los dos casos que la motivaban (Rajas + Frijoles Rojos
  $14, Rajas + Requesón $16) ya salen solos con `modificador_excepciones`. Si algún día hace
  falta quitar una comisión a mano, va con motivo guardado y con roles, en otro plan.
- 2026-12-11 — **El pico de gallo entra** como grupo `extra` (0 a sin tope, `precio_combinada`
  0) con `precio_delta` 2. Se suma siempre, sea combinada, pareja o guiso solo.

## Pendiente de resolver

El plan está cerrado. Lo que queda abierto vive en otro lado:

- Confirmar con el dueño que una pareja sin comisión más un tercer guiso es combinada ($16):
  está como supuesto en `reglas-negocio.md`.
- La orden **PRUEBA 013** (`288f28b9-9c02-4078-a055-6c0a76bf917d`), cerrada y cobrada ($93.00),
  se queda hasta la limpieza previa al despliegue (Candidatos de `.docs/002_specs/README.md`).
- Los 3 productos de prueba, inactivos, entran en esa misma limpieza.
- Los privilegios de más de `anon`: deuda 014.

## Estado BD

**Ejecutados por el usuario el 2026-12-11:** `01_ddl_modificadores.sql`,
`02_rls_modificadores.sql`, `03_seed_grupos_y_tortilla.sql`, `04_seed_catalogo.sql` y
`05_data_desactivar_prueba.sql`. Comprobado el mismo día con
consultas de solo lectura:

| Qué | Resultado |
|---|---|
| Tablas | `modificador_grupos`, `modificadores`, `modificador_excepciones`, `orden_item_modificadores`, las cuatro con RLS |
| Columna | `productos.grupos_modificadores`, `ARRAY`, nula |
| Políticas | 1 de `select` en cada tabla de catálogo; `select`, `insert`, `update` y `delete` en `orden_item_modificadores`. Todas para `anon` |
| `GRANT` a `anon` | `SELECT` en las tres de catálogo; los cuatro de CRUD en `orden_item_modificadores` |
| Grupos | `tortilla` 1-1 combinada 0 · `guiso` 1-3 combinada 2 · `extra` 0-sin tope combinada 0 |
| Modificadores | Maíz 0 · Harina 1 · Pico de gallo 2 · 16 guisos, con precio solo Queso 2 y Requesón 2 |
| Productos | 45 en total, 42 activos: Bebidas 23, Conservas 8, Extras 1, Gorditas 1 (`Gordita`, $14/$12, `{tortilla,guiso,extra}`), Postres 9. Sin nombres repetidos; todos con `precio_empleado = precio_venta − 2` |
| Prueba | Los 3 productos de prueba con `activo = false` |
| Categorías | Se crearon `Postres` y `Conservas`; `Otros` sigue vacía |
| Parejas | 6 en `modificador_excepciones`, las de la hoja `EXCEPCIONES` |
| Vacía | `orden_item_modificadores`: 0 filas, como se esperaba |

`anon` además tiene `REFERENCES`, `TRIGGER` y `TRUNCATE` en las cuatro tablas. **No lo
pusieron estos scripts**: vienen de los privilegios por defecto del esquema `public` (rol
`postgres`) y las tablas viejas (`productos`, `categorias`, `orden_items`, `pagos_venta`,
`empleados`) los tienen igual. PostgREST no expone `TRUNCATE`, así que hoy no se alcanza desde la
llave pública. Registrado como deuda [014](../../003_deuda/014_PrivilegiosDeMasAnon.md).

Ya no queda script pendiente de este plan.
