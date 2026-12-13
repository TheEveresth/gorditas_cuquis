# 020 — Pasos

Los scripts de `sql/` **los ejecuta el usuario**, no el agente. Toda prueba que guarde algo la
hace el usuario desde la app y queda en producción: se anota qué quedó.

---

## Paso 1 — Confirmar claves con el dueño (cerrado 2026-12-12)

Archivos: `01_spec.md` (preguntas abiertas), `sql/02_seed_claves.sql`.
Criterio de aceptación: las tres preguntas de la spec tienen respuesta anotada en `04_avance.md`
y la tabla de `sql/02` coincide con ella.

## Paso 2 — Columna y función en la base

Archivos: `sql/01_ddl_clave_modificadores.sql`, `sql/03_fn_guardar_modificador_clave.sql`.
Criterio de aceptación, con consultas de solo lectura después de correrlos:
- `modificadores.clave` existe, nula, con su `check` y el índice único `(grupo, clave)`;
- `anon` puede leerla (`has_column_privilege('anon', 'public.modificadores', 'clave', 'select')`);
- solo existe `admin_guardar_modificador(uuid, uuid, text, text, numeric, boolean, text)` y `anon`
  tiene `EXECUTE`;
- Catálogos › Gordita sigue guardando un guiso con el código de hoy (sin `p_clave`).

Pendiente de ejecutar: `sql/01`, `sql/03`.

## Paso 3 — Cargar las claves

Archivos: `sql/02_seed_claves.sql`.
Criterio de aceptación: la consulta del final no devuelve filas (ningún guiso ni tortilla activo
sin clave) y no hay dos claves iguales en un grupo.
Pendiente de ejecutar: `sql/02` (después de `sql/01`).

## Paso 4 — Clave en Catálogos

Archivos: `js/core/datos.js`, `js/pantallas/catalogos.js`, `catalogos.html` (`?v=`).
- Diálogo de guiso, tortilla y extra con campo "Clave" (opcional, 1 a 4, se convierte a
  mayúsculas al escribir). Columna "Clave" en la tabla de cada grupo.
- Los errores de la RPC (clave repetida, formato) se muestran en el campo.

Criterio de aceptación: el usuario cambia la clave de un guiso y la regresa; `bitacora_catalogos`
tiene las dos filas con `clave` en `antes`/`despues`. Una clave repetida muestra el error sin
guardar.

## Paso 5 — Modelo de la orden con claves

Archivos: `js/core/datos.js` (consultas de paquetes y cola), `js/core/orden.js`.
- `renglon()` devuelve además `claves`, `claveTortilla` y `codigo`.
- `codigo`: las claves de los guisos unidas con `+`; si **alguna** falta, el nombre completo de
  hoy ("Gordita de Rajas", "Gordita combinada" + guisos).

Criterio de aceptación: `node --check` limpio; en la consola de `pedidos.html`,
`modeloOrden.renglon(item)` de una orden existente trae el `codigo` esperado; Pedidos, el panel,
el ticket y el historial se ven igual que antes.

## Paso 6 — Comanda con claves grandes

Archivos: `js/core/comanda.js`, `css/03-pantallas.css`, `?v=` de `tomar-orden`, `pos`,
`pedidos`, `historial`, `caja`.

Formato (dentro de cada paquete):

```
       GORDITAS CUQUIS            <- ancho fijo, como hoy
       COMANDA COCINA
--------------------------------
ORDEN #128               MESA 3
Hora: 12/12/2026, 13:05
--------------------------------
Abraham                           <- cliente, letra grande, sin negrita
--------------------------------
PAQUETE 1
  MAÍZ                            <- letra grande, sin negrita
  1  R+Q
  1  PR
  1  HV
  HARINA
  1  FQ
  1  CH
     NOTA: sin cebolla            <- ancho fijo, chica
  + 2 x AGUA DE HORCHATA          <- lo que no es gordita, como hoy
--------------------------------
TOTAL: 5 GORDITAS
```

- Letra grande: Arial `4.2mm`, peso 400 (el "Gracias" del ticket es 4.2 mm a 800). La llevan
  el nombre del cliente, los encabezados de tortilla y los renglones de gordita. Un nombre largo
  se parte en renglones; no se recorta.
- Combinada: claves unidas con `+` (`R+Q`).
- Extras en el mismo renglón y en grande, entre paréntesis: `1 FQ (PG)` (cambio del 2026-12-12). Notas de renglón, de orden y excepciones, en chico.
- Reimpresión y "AGREGADO A LA ORDEN" conservan sus avisos.
- `huella()` sin claves. `ticket.js` sin cambios.
- La vista previa en pantalla usa el mismo HTML.

Criterio de aceptación: vista previa en `pedidos.html` de una orden existente con gorditas de las
dos tortillas y una combinada (la orden la crea el usuario si no hay una; se anota cuál); el
usuario imprime **una** comanda en la térmica y confirma que se lee bien y no sale tenue. Si sale
tenue, peso 500 y se reimprime. El ticket del cliente sale igual que antes.

## Paso 7 — Cierre (hecho 2026-12-12)

Documentar en `.docs/001_arquitectura/esquema-bd.md` (columna y firma nueva) y en
`reglas-negocio.md` (formato de la comanda); proponer para `MEMORY.md` y `decisiones.md`.
Índice del plan a `cerrado`.
