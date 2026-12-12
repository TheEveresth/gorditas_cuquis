# 013 — Pasos

Cada paso se puede terminar y comprobar de una vez. Los scripts de `sql/` **los ejecuta el
usuario**, no el agente.

---

## Paso 1 — Cerrar las reglas con el dueño · **hecho el 2026-11-22**

Archivos: `01_spec.md`, `.docs/001_arquitectura/reglas-negocio.md`

Las reglas quedaron en `01_spec.md` › Cómo cobra el negocio, con los casos que tienen que
cuadrar, y el detalle de cómo se preguntó está en `04_avance.md`.

Hubo que preguntar dos veces. La primera ronda salió con una lectura equivocada de
`reglas-negocio.md` —que las comisiones se acumulaban por guiso—, y el dueño corrigió: existe el
**recargo por combinada**, que es otra cosa. `reglas-negocio.md` tenía dos renglones falsos por
eso y se corrigieron.

Criterio de aceptación: cumplido. `sql/03_seed_grupos_y_tortilla.sql` siembra `tortilla` 1-1 con
`precio_combinada` 0 y `guiso` 1-3 con `precio_combinada` 2.

---

## Paso 2 — Crear las tablas · **hecho el 2026-12-11**

Archivos: `sql/01_ddl_modificadores.sql`, `sql/02_rls_modificadores.sql`

Los dos scripts, en ese orden y **en la misma sesión**: la tabla nace con RLS prendido por el
disparador `ensure_rls`, así que entre el `01` y el `02` no se puede leer nada.

Criterio de aceptación: la consulta del final del `02` muestra las cuatro tablas con su política y
el `GRANT` correspondiente para `anon`, y `select * from public.modificador_grupos` responde sin
`42501`.

Ejecutados por el usuario el 2026-12-11: `sql/01_ddl_modificadores.sql`, `sql/02_rls_modificadores.sql`. Comprobado.

---

## Paso 3 — Sembrar los grupos y las tortillas · **hecho el 2026-12-11**

Archivos: `sql/03_seed_grupos_y_tortilla.sql`

Lo que no depende del catálogo de productos: los tres grupos, las dos tortillas y el pico de
gallo.

Criterio de aceptación: tres filas en `modificador_grupos` —`tortilla` 1-1 con
`precio_combinada` 0, `guiso` 1-3 con `precio_combinada` 2, `extra` 0-sin tope con 0— y tres en
`modificadores`: `Maíz` 0, `Harina` 1 y `Pico de gallo` 2.

Ejecutado por el usuario el 2026-12-11: `sql/03_seed_grupos_y_tortilla.sql`. Comprobado.

---

## Paso 4 — Cargar el catálogo real · **hecho el 2026-12-11**

Archivos: `sql/04_seed_catalogo.sql`, `sql/05_data_desactivar_prueba.sql`,
`sql/99_rollback_catalogo.sql` — escritos el 2026-12-11; el `04` y el `05` los ejecutó el
usuario ese mismo día. Comprobado.

Sale del Excel leído el 2026-12-11 (ver `01_spec.md` › De dónde sale el catálogo) y se cotejó
contra él renglón por renglón: 41 productos, 16 guisos y 6 parejas, sin diferencias. El `04` da de alta los 41 productos de precio
plano y la gordita, los 16 guisos con su `precio_delta`, las seis parejas de `EXCEPCIONES` en
`modificador_excepciones`, y pone `grupos_modificadores = '{tortilla,guiso,extra}'` en la
gordita.

Categorías: Bebida → `Bebidas`, Servicio → `Extras`; `Postres` y `Conservas` se crean.
`precio_empleado` = precio − 2.

Los 3 productos de prueba se **desactivan** con el `05` (apuntados por `id`); no se borran,
porque 106 renglones de órdenes de prueba los referencian.

Mientras no exista el paso 5, la `Gordita` se captura como un producto plano de $14, sin
guisos. No hay ventas reales, así que no afecta, pero no conviene operar con ella hasta
entonces.

Criterio de aceptación: `select count(*) from productos where activo` da 42 (41 + la gordita,
con los 3 de prueba ya desactivados);
`select nombre, precio_delta from modificadores where grupo='guiso'` da 16 filas, y las únicas
con `precio_delta = 2` son `Queso` y `Requesón`. Los de nombre compuesto ("Papa con Queso") son
**una** fila cada uno, en `0`. `modificador_excepciones` tiene 6 filas.

---

## Paso 5 — Capturar la gordita con sus modificadores · **hecho el 2026-12-11**

Archivos: `tomar-orden.html`, `js/pantallas/tomar-orden.js`, `js/core/datos.js`,
`css/03-pantallas.css`

**La captura empieza por el guiso** (decidido el 2026-12-11). La categoría Gorditas muestra un
botón por guiso activo —"Gordita de rajas", "Gordita de chicharrón"…—, leídos de
`modificadores where grupo = 'guiso'`. **No son productos**: todos son el mismo producto
`Gordita` con ese guiso ya elegido, así que no hay 16 filas repetidas en `productos` y el
reporte por guiso sale de `orden_item_modificadores`.

Al tocar uno se abre un panel chico con:

- la tortilla, con **Maíz** ya marcado (un toque para cambiar a Harina);
- el botón **Combinar**, que abre la lista de guisos para agregar el segundo y el tercero,
  respetando el `maximo` del grupo; cada guiso agregado se puede quitar;
- los extras (Pico de gallo), sin marcar;
- el **precio armado** y el botón para agregar el renglón.

**La comisión no tiene casilla.** El cajero no decide si se cobra: la calcula la pantalla con las
reglas de abajo y la muestra desglosada antes de agregar. Si una pareja nueva no debe cobrar, se
da de alta en `modificador_excepciones`, no se resuelve renglón por renglón.

`precio_unitario` se guarda ya sumado, y los modificadores elegidos se guardan en
`orden_item_modificadores` con su `nombre` y `precio_delta` copiados.

Al combinar con un segundo guiso, la pantalla cambia sola a precio de combinada: quita las comisiones
de los guisos y suma el `precio_combinada` del grupo, una vez. **Excepto** si los dos guisos
forman una pareja de `modificador_excepciones` (en cualquier orden): entonces no cobra ni
comisión ni recargo. Con un tercer guiso vuelve a ser combinada. Como **solo la gordita** lleva
`grupos_modificadores`, los otros ≈45 productos se comportan exactamente como hoy.

Criterio de aceptación: **cinco capturas**, todas con tortilla de maíz, y en cada una se cumple
la invariante `precio_unitario = precio_venta + suma de los precio_delta del renglón`:

| Captura | `precio_unitario` | Filas en `orden_item_modificadores` |
|---|---|---|
| Rajas con queso | `14.00` | `Maíz` 0 · `Rajas` 0 · `Queso` **0** (pareja sin comisión) |
| Rajas con frijoles rojos | `14.00` | `Maíz` 0 · `Rajas` 0 · `Frijoles Rojos` 0, **sin** `Combinada` |
| Puro queso | `16.00` | `Maíz` 0 · `Queso` 2 |
| Chicharrón y queso | `16.00` | `Maíz` 0 · `Chicharrón` 0 · `Queso` **0** · `Combinada` 2 |
| Frijoles, huevo y chicharrón | `16.00` | `Maíz` 0 · los tres guisos en 0 · `Combinada` 2 |

La cuarta captura es la que hay que mirar con lupa, porque es donde se equivocaba el primer borrador
de este plan: el `Queso` se guarda en **0**, no en 2. Lo que se copia a
`orden_item_modificadores.precio_delta` es **lo que se cobró por ese modificador**, no lo que dice
el catálogo; el catálogo sigue alcanzable por `modificador_id`. Es lo que hace que la invariante
valga y que el ticket pueda explicar el precio sin recalcularlo.

Un refresco, como no tiene `grupos_modificadores`, sigue agregándose con un solo toque.

**Estado (2026-12-11):** el código está y se probó **sin guardar**: el cálculo de precio con el
catálogo real en 13 casos (los cinco de arriba y ocho más), y el panel en el navegador hasta el
carrito, revisando lo que se mandaría a la base. Después el usuario guardó desde la app la orden
**PRUEBA 013** con las cinco capturas: 5 renglones ($14, $14, $16, $16, $16; total $76.00), 17
filas en `orden_item_modificadores`, la invariante vale en los cinco y solo `Combinada` va sin
`modificador_id`. La orden sigue abierta para usarla en los pasos 6, 7 y 8.

---

## Paso 6 — Mostrar lo que lleva el renglón · **hecho el 2026-12-11**

Archivos: `js/pantallas/pos.js`, `pos.html`, `js/pantallas/pedidos.js`, `js/pantallas/cuentas.js`,
`js/core/datos.js`, `css/03-pantallas.css`

El cobro y la comanda muestran cada renglón con sus modificadores: "Gordita — Harina, Queso con
requesón". La cocina lo necesita más que el cajero.

Aprovechando que se toca `pos.js`, cerrar aquí la deuda
[012](../../003_deuda/012_TotalCuentaIncluyeLoPagado.md).

Criterio de aceptación: la combinada de chicharrón y queso del paso 5 se ve con lo que lleva
—la tortilla, los dos guisos y `Combinada`— en `pos.html` y en `pedidos.html`, y el total de la
cuenta deja de sumar lo ya pagado.

**Cómo quedó (2026-12-11):**

- `pos`: debajo de cada renglón, "Maíz · Chicharrón · Queso · Combinada +$2", más la nota si la
  hay. El total de abajo se llama **Por cobrar** y suma solo lo no pagado; lo que se guarda en
  `ordenes.total` sigue siendo la cuenta completa, porque `cuentas` y `mesas` lo usan así.
- `pedidos`: "1 x Gordita — Maíz, Chicharrón, Queso". **Sin** `Combinada`: es dinero y a la
  cocina no le dice nada. Ajuste al criterio de arriba.
- `cuentas`: con la mesa sin cuentas dice "Esta mesa no tiene cuentas abiertas." (lo menor de la
  deuda 012).
- **La `Gordita` ya no sale en la rejilla de `pos`.** Ahí se habría agregado a $14 sin guisos y,
  peor, al tocarla le habría sumado cantidad a una gordita combinada de la cuenta (la rejilla
  junta renglones por `producto_id`). Además, un renglón con modificadores ya no se junta desde
  la rejilla. **Consecuencia:** a una cuenta ya abierta no se le pueden agregar gorditas desde
  el cobro; ver Pendiente en `04_avance.md`.

Verificado con PRUEBA 013 sin escribir en la base: `pedidos` y `cuentas` solo leen al cargar;
`pos` se abrió en una copia temporal con las escrituras de `datos` bloqueadas (al cargar,
`pos` guarda el total en `ordenes`). El cobro parcial se simuló en la memoria de la página:
Por cobrar bajó de $76 a $60 con el total guardado en $76.

---

## Paso 7 — Agregar gorditas a una cuenta abierta, desde el cobro · **hecho el 2026-12-12**

Archivos: `pos.html`, `js/pantallas/pos.js`, `css/03-pantallas.css` y, si se comparte la
lógica, un archivo nuevo en `js/core/` (ver abajo)

Agregado el 2026-12-12. Desde el paso 6 la rejilla de `pos` no ofrece la `Gordita`, porque ahí
salía a $14 sin guisos y le sumaba cantidad a una gordita combinada. Y `tomar-orden` siempre
crea una orden nueva. Resultado: a una mesa que ya tiene cuenta no se le puede pedir otra
gordita. Este paso lo arregla con **el mismo panel del paso 5**, dentro de `pos`.

- La rejilla de `pos` vuelve a mostrar un botón por guiso ("Gordita de rajas"…), con su precio.
- Al tocarlo se abre el mismo panel: tortilla, Combinar (máx. 3), extras, nota y desglose.
- Al dar Agregar, el renglón **se guarda en ese momento** en el paquete activo, con sus
  modificadores (`datos.agregarItemConModificadores`), como hace `pos` con cualquier producto.
  Después se recarga la cuenta y se actualiza el total de la orden.
- Cada gordita entra como renglón nuevo. Para pedir otra igual está el botón `+` del renglón.
- Un renglón con modificadores sigue sin juntarse con nada desde la rejilla.

**Decisión a tomar al empezar:** el panel y `armarPrecioGordita()` viven hoy en
`tomar-orden.js`. Copiarlos a `pos.js` deja el precio en dos lugares, que es justo lo que este
plan quiere evitar. La propuesta es moverlos a un archivo compartido —por ejemplo
`js/core/gordita.js`, cargado después de `datos.js` en las dos pantallas— y el marcado del
panel a una función que lo pinte. Eso cambia la estructura del repo y el orden de los
`<script>`, así que se confirma con el usuario y se actualiza `AGENTS.md`.

**Decidido el 2026-12-12: se comparte.** `js/core/gordita.js` define `gorditas` con el precio
(`armarPrecio`), los botones por guiso y el panel, que el módulo monta él mismo (el marcado ya
no está en `tomar-orden.html`). Cada pantalla solo decide qué hace con la gordita armada:
`tomar-orden` la pone en el carrito; `pos` la guarda en ese momento en la cuenta. Se carga
después de `datos.js`, solo en esas dos pantallas. Actualizados `AGENTS.md`, la skill
`pantalla-cuquis` y `README.md`.

Probado sin escribir en la base: los 13 casos de precio contra el módulo (más el de este paso,
requesón de harina = $17); `tomar-orden` hasta el carrito; y `pos` en una copia temporal que
registraba en vez de guardar: mandaría un renglón de $17 al paquete de PRUEBA 013 con Harina 1
y Requesón 2, y luego recargaría la cuenta.

**Prueba del usuario (2026-12-12), comprobada con `select`:** agregó desde el cobro la gordita
de requesón de harina a PRUEBA 013. Quedó un renglón de $17.00 en el mismo paquete, con
`Harina` 1 y `Requesón` 2 en `orden_item_modificadores` y la invariante cumplida;
`ordenes.total` y `subtotal` en $93.00, igual a la suma de los 6 renglones; sin pagos. En
`pedidos` aparece como "1 x Gordita — Harina, Requesón".

Criterio de aceptación (lo prueba el usuario, porque escribe en la base): en PRUEBA 013, desde
el cobro, agregar una **gordita de requesón de harina**. Debe aparecer como renglón nuevo de
**$17.00** con "Harina +$1 · Requesón +$2"; en la base, un `orden_items` de 17.00 con dos
filas en `orden_item_modificadores` (Harina 1, Requesón 2), la invariante cumplida, y
`ordenes.total` en **$93.00**. La misma gordita aparece en `pedidos`. Los demás productos se
siguen agregando con un toque.

---

## Paso 8 — Cobrar y comprobar que la base no cambió de opinión · **hecho el 2026-12-12**

Archivos: ninguno (verificación)

Cobrar la cuenta de prueba y comprobar que `cobrar_items` —que **no se tocó**— guarda el monto
correcto. Se cobra PRUEBA 013 ya con la gordita del paso 7.

Criterio de aceptación: `pagos_venta.monto` de ese cobro es igual a la suma de
`cantidad * precio_unitario` de los renglones cobrados, con la combinada de $16 dentro. Los datos
de prueba que queden se avisan y se acuerda cómo se limpian (skill `verificar-cambio`).

**Resultado (2026-12-12), comprobado con `select`:** el usuario cobró PRUEBA 013 completa, en
efectivo. Un solo `pagos_venta` de **$93.00**, igual a la suma de `cantidad * precio_unitario`
de los 6 renglones (las dos combinadas de $16 y la de requesón de harina de $17 dentro); los
6 renglones `pagado`; la orden `cerrada`, con `closed_at` y `estado_preparacion = entregado`.
`cobrar_items` no se tocó y cobró bien los renglones con modificadores.

---

## Paso 9 — Cerrar · **hecho el 2026-12-12**

Archivos: `.docs/001_arquitectura/esquema-bd.md`, `reglas-negocio.md`,
`.docs/003_deuda/001_*`, `002_*`, `012_*`, `README.md` de deuda y de specs, `04_avance.md`

Las tablas nuevas al esquema; las reglas de precio pasan a "ya está en el sistema"; se cierran
las deudas 001 y 002 (la 012 se cerró en el paso 6); el plan pasa a `cerrado`. Código y documentación en commits separados.

Hecho el 2026-12-12: `esquema-bd.md` (las cuatro tablas y la columna), `reglas-negocio.md`
(sección "Precio de la gordita" en lo que ya está en el sistema), `mapa-sistema.md`, deudas 001 y
002 cerradas, índices de deuda y de planes, `MEMORY.md`. Este paso no tocó código.
