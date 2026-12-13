# 020 — Impacto

Revisado en solo lectura el 2026-12-12: 16 guisos, 2 tortillas y 1 extra activos en
`modificadores`; `admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean)` en la base
igual a `017_CatalogosAdmin/sql/03_fn_admin_catalogos.sql`.

## Base

| Objeto | Cambio | Script |
|---|---|---|
| `modificadores` | columna `clave text` nula, `check` de 1 a 4 `[A-Z0-9]`, índice único parcial `(grupo, clave)` | `sql/01` |
| `modificadores` (datos) | las claves acordadas con el dueño | `sql/02` |
| `admin_guardar_modificador` | nuevo parámetro `p_clave text default null`; valida y guarda; la bitácora ya la registra (`to_jsonb`) | `sql/03` |

- `anon` ya tiene `select` sobre la tabla completa: la columna nueva se lee sin otro `GRANT`
  (se comprueba al correr 01).
- La función nueva se crea **antes** de borrar la vieja, en el mismo script, y `p_clave` tiene
  `default null`: el `datos.js` de hoy (sin `p_clave`) sigue funcionando entre el script y el
  despliegue del código.
- Las órdenes guardadas no cambian. `orden_item_modificadores` copia `nombre`, no la clave; la
  comanda la toma del catálogo por `modificador_id`. Si un guiso cambia de clave, una reimpresión
  sale con la clave nueva (aceptado: es papel de cocina).

## Código

| Archivo | Cambio |
|---|---|
| `js/core/datos.js` | `paquetesDeOrden` y la cola de cocina piden `modificadores ( grupo, clave )`; `adminGuardarModificador` manda `p_clave` |
| `js/core/orden.js` | `renglon()` agrega `claves` (de guiso), `claveTortilla` y `codigo` (`R+Q`, o el nombre si falta alguna clave) |
| `js/core/comanda.js` | la comanda deja de ser solo texto: arma HTML con el encabezado actual (ancho fijo) y las gorditas en letra grande, agrupadas por tortilla. `enviar()` acepta cuerpo HTML además de texto, sin cambiar lo que usa `ticket.js` |
| `css/03-pantallas.css` | `.comanda-vista` pasa de `<pre>` a un contenedor con las mismas dos letras, para que la vista previa se parezca al papel |
| `js/pantallas/catalogos.js` | campo **Clave** al dar de alta o editar un guiso, tortilla o extra; columna "Clave" en la tabla |
| `catalogos.html`, `tomar-orden.html`, `pos.html`, `pedidos.html`, `historial.html`, `caja.html`, `dashboard.html` | subir `?v=` de los archivos tocados |

No cambian: `ticket.js` (usa `comandas.formato` y `enviar` con texto, que se conservan),
`gordita.js` (precio), `tomar-orden.js` y `pos.js` (capturan con nombre completo).

## Riesgos

- **Huella de reimpresión** (`comanda.js` › `huella`): se calcula con los renglones; si incluye
  la clave, cambiar una clave haría decir "la orden cambió". Se calcula sin la clave.
- **Letra tenue**: ver la spec; se ajusta el peso tras imprimir en la PV-IMP-58MM-SC.
- **Ancho**: a 4.2 mm de alto caben ~18 caracteres por renglón en 48 mm. `12 PR+FQ+CH` cabe; una
  combinada de tres guisos sin claves (nombres completos) se parte en dos renglones con sangría.

## Deuda que roza

- 019 (operaciones sin token): no la toca; `admin_guardar_modificador` ya revisa el token.
- 014 (privilegios de más de `anon`): no los amplía.
