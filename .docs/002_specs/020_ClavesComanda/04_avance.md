# 020 — Avance

## 2026-12-12 — Plan escrito

Spec, impacto, pasos y los scripts `01`, `02` (claves propuestas, sin confirmar), `03` y `99`, a
partir de la base revisada en solo lectura ese día y de tres fotos de comandas a mano. Falta que
el dueño responda las preguntas de `01_spec.md` antes de correr `02`.

## 2026-12-12 — Paso 1 cerrado: claves acordadas

El usuario respondió en el chat:
- Se siembran las claves propuestas tal cual; las que no coincidan se corrigen desde
  Catálogos › Gordita (paso 4). `D` de la foto 2 queda como Discada = `DIS`.
- La combinada se imprime con `+` (`R+Q`).
- El nombre del cliente va en letra grande, igual que las gorditas (cambio al paso 6).

## 2026-12-13 — Claves confirmadas por el dueño

Las claves sembradas (incluidas las deducidas: FR, HR, NH, NR, PQ, Q, R, REQ, S) están bien. Le
pareció bien poder cambiarlas desde Catálogos › Gordita si hiciera falta.

## Estado BD

| Script | Estado |
|---|---|
| `sql/01_ddl_clave_modificadores.sql` | ejecutado por el usuario el 2026-12-12 |
| `sql/02_seed_claves.sql` | ejecutado por el usuario el 2026-12-12 |
| `sql/03_fn_guardar_modificador_clave.sql` | ejecutado por el usuario el 2026-12-12 |
| `sql/99_rollback_claves.sql` | escrito; solo si hay que deshacer |

## 2026-12-12 — Scripts corridos por el usuario

Comprobado en solo lectura: `modificadores.clave` con su `check` y su índice, `anon` la lee; una
sola `admin_guardar_modificador` (7 argumentos) con `EXECUTE` para `anon`; las 19 opciones con la
clave acordada.

## 2026-12-12 — Pasos 4, 5 y 6 hechos

- Catálogos › Gordita: columna "Clave" y campo en el diálogo (mayúsculas al escribir, revisa
  formato y repetidas antes de mandar; la RPC vuelve a revisar).
- `orden.js`: `renglon()` trae `codigo` (`R+Q`, vacío si falta alguna clave), `claveTortilla`,
  `cargoTortilla` y `clavesExtra`.
- `comanda.js`: `piezas()` → `texto()` y `html()`. Cliente, encabezados de tortilla y gorditas en
  Arial 4.2 mm peso 400 (`PESO_GRANDE`); lo demás como antes. `enviar()` acepta `cuerpo` HTML;
  `ticket.js` y la caja no cambian. `huella()` ignora las claves.
- Cambio al plan: las gorditas iguales del mismo paquete y tortilla se suman (`2 FQ`), como en el
  papel; antes salían renglón por renglón.
- Rutas en `?v=2026-12-12v`.

Verificado: `node --check` de los cuatro scripts; en el navegador, sin sesión y sin escribir, la
comanda de las órdenes #43 y #51 (de prueba) armada con `comandas.html()`, en la vista previa y en
el HTML que va a la impresora (cabe en 48 mm).

Sin verificar: el diálogo de Catálogos con sesión (guardar una clave escribe en la base) y la
impresión en la térmica. Los dos los prueba el usuario (criterios de los pasos 4 y 6).

## 2026-12-12 — Prueba en la térmica y extras en grande

El usuario imprimió la orden #57 (de prueba, "Pruebas Claves"): las claves grandes se leen bien
con peso 400. El extra salía en otro renglón y en chico (`+ PG`); cambio al plan: va en el mismo
renglón y en grande, entre paréntesis para no confundirlo con un guiso: `1 FQ (PG)`. Visto en el
HTML que va a la impresora. Rutas en `?v=2026-12-12w`.

El usuario reimprimió la #57: `FQ (PG)` se lee bien.

## 2026-12-12 — Plan cerrado

Quedó todo lo de la spec. Documentado en `esquema-bd.md`, `reglas-negocio.md` y una decisión en
`decisiones.md`. Sin probar por el usuario: guardar una clave desde Catálogos › Gordita (paso 4);
el código pasa la clave y la RPC está verificada en la base, pero el diálogo no se usó con sesión.
Datos de prueba que dejó este plan: la orden #57 ("Pruebas Claves"); se borra con la limpieza
previa al despliegue.
