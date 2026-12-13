# 015 — Avance

## 2026-12-12 — Plan y decisiones

Decisiones del usuario en el chat:
- Nombre: letras con acentos, ñ y espacios. Teléfono: números, máximo 10, opcional.
- "Para llevar": se quita el menú y la pantalla (solo la usaban el menú y un acceso del panel).
- Estados de mesa: Por preparar → Comiendo → Listo para cobrar → Entregada al cobrar.
- Ticket: logo, teléfono y dirección; cierre "¡Gracias por su preferencia!" destacado, solo en
  el ticket de cobro.
- Fuzetea y Powerade van en Especiales.
- La térmica está solo en la PC del usuario; hoy usa Opera GX y puede cambiar de navegador. Las
  comandas ya se han probado en la impresora física.

Pendientes de confirmar: el número consecutivo de orden (`folio`) en la base; teléfono y
dirección exactos para el ticket; si cada cobro parcial imprime su propio ticket.

## 2026-12-12 — Paso 1 (Grupo A) hecho

| Punto | Cómo quedó |
|---|---|
| 1 | La tarjeta de gordita muestra solo el guiso, más grande; la búsqueda sigue encontrando "gordita de rajas" y el nombre completo queda en el `title` y para el lector de pantalla |
| 2 | Nombre: se eliminan al escribir o pegar los caracteres que no son letra ni espacio (`\p{L}\p{M}\s`); espacios repetidos se juntan al guardar. Teléfono: solo dígitos, máximo 10, opcional |
| 3a | Botón de descartar en la cabecera de cada paquete de Nueva orden; confirma si tiene productos, renumera los que quedan y nunca deja la orden sin paquete |
| 6 | Al guardar ya no hay un diálogo intermedio: sale directo la vista previa de la comanda ("Continuar sin imprimir" / "Imprimir comanda") |
| 9 | Pedidos: el detalle va plegado; la cabecera dice cuántos productos y si hay excepción o notas. Lo desplegado se respeta al buscar o marcar lista |
| 10 | Se borraron `para-llevar.html` y `js/pantallas/para-llevar.js`; se quitó del menú y del panel. Docs y skills actualizadas |
| 11 | El cobro solo ofrece Efectivo y Tarjeta; el panel sigue mostrando la transferencia histórica |

Extra: en el cobro el renglón de una gordita dice "Gordita de Barbacoa" en lugar de "Gordita".
Las rutas de CSS/JS pasaron a `?v=2026-12-12b`.

Verificado en el navegador con las escrituras bloqueadas, incluido el renglón del cobro. No
verificado: guardar de verdad (la vista previa se probó llamándola sobre una orden existente).

Nota: los `.html` no llevan versión en la ruta; si el navegador del POS tiene uno viejo en caché,
carga el `.js` nuevo con el HTML anterior y falla. Tras actualizar, recargar con Ctrl+F5.

## 2026-12-12 — Datos del ticket y decisión sobre los id

- Ticket: tel. fijo 675 867 0877, WhatsApp 675 129 6257, Juárez 202, Villa Unión, Dgo., C.P.
  34800. Un solo ticket al cerrar la cuenta (no uno por cobro parcial); si hubo varios pagos,
  el ticket los lista todos.
- El usuario preguntó si los `id` (uuid) pueden volverse autoincrementables. Decisión: los `id`
  se quedan como uuid y se agrega `folio` consecutivo aparte. Cambiar la llave primaria
  obligaría a reescribir las llaves foráneas de `orden_items`, `orden_paquetes` y `pagos_venta`,
  toda la app y los registros de comandas impresas, con riesgo de perder relaciones en
  producción, para ganar solo lo que `folio` ya da: un número legible.

## 2026-12-12 — Paso 4 (ticket) hecho y scripts del paso 5 escritos

- `js/core/ticket.js` (global `tickets`) y `img/logo-ticket.png` (320 px, 1 bit).
- `comanda.js` expone `enviar(texto, { titulo, cabecera, pie })` y su formato; el ticket los
  reutiliza. `orden.js` agrega `modeloOrden.numero(orden)`: `folio` si existe, si no el uuid
  corto. `datos.pagosDeOrden(ordenId)`.
- `pos.js`: al cerrar la cuenta sale la vista previa del ticket ("Continuar sin ticket" /
  "Imprimir ticket"). Si fue en efectivo, lleva recibido y cambio de ese último cobro.
- Verificado en el navegador con las escrituras bloqueadas, sobre una orden ya cerrada: vista
  previa, 32 columnas máximo, documento de impresión con logo y agradecimiento. No verificado:
  el cobro real y la impresión física.

## 2026-12-12 — Pasos 6, 7 y 8 hechos

- **Folio en todas las pantallas.** `ui.folio(orden)` devuelve `folio` si la orden lo trae y si
  no los 6 caracteres del uuid; pedidos, cuentas, panel, cobro, comanda y ticket lo usan.
- **Estados de mesa.** `modeloOrden.estado(valor, tipo)` da los textos de mesa ("Por
  preparar", "Comiendo", "Listo para cobrar") y `modeloOrden.siguienteEstado(orden)` el botón
  que toca ("Marcar servida", "Pidió la cuenta"; para llevar "Marcar lista").
  `datos.cambiarEstadoPreparacion` reemplaza a `marcarOrdenLista` y solo toca órdenes abiertas.
  Pedidos pasó a tres columnas; la tarjeta se acomoda al ancho de su columna (container query),
  sin desborde a 1024 px.
- **Subcategorías.** El catálogo muestra solo las categorías principales; al elegir una con
  hijas aparece una segunda fila (Todas, Aguas, Especiales, Jugos, Refrescos). "Bebidas" sin
  subcategoría muestra las 23.
- **Historial** (`historial.html`, `historial.js`, `datos.historialOrdenes`, menú
  "Historial"). La base filtra y pagina de 50 en 50. Las fechas son de alta. Detalle con
  renglones y pagos; desde ahí comanda, ticket (cobradas) o abrir la cuenta (abiertas).
- Rutas a `?v=2026-12-12c`.

Verificado en el navegador con las escrituras bloqueadas: subcategorías; las tres etapas de una
mesa y el intento de cambio (un PATCH con `estado=eq.abierta`, bloqueado); historial con cada
filtro solo y combinado, cuyos conteos coinciden con `count(*)` en la base (49 total, 46
cobradas, 3 abiertas, 2 "juan", 6 de hoy, 3 con "618"); 1024 px y 375 px. No verificado: el
cambio de estado real, porque escribe.

## 2026-12-12 — Editar pedidos, márgenes de impresión e icono plegado

Pedido del usuario: editar un pedido no debe llevar al cobro; se deben poder agregar productos;
no se resta lo cobrado ni lo de una orden ya servida.

- **Edición en la captura** (`tomar-orden.html?editar=<id>&volver=...`). Carga la orden con
  sus paquetes; lo que ya estaba se marca `existente`. Reglas: lo cobrado no se suma, resta ni
  quita; en una orden `servido`/`listo` lo existente solo puede volver a su cantidad original
  (deshacer lo que se acaba de sumar), y ningún paquete con algo así se descarta. Tipo y mesa
  quedan fijos. Al guardar se escribe solo la diferencia (borrados, cantidades, renglones y
  paquetes nuevos, datos del cliente, total). Si se agregó algo a una orden servida, vuelve a
  "por preparar". No es una sola transacción, como el alta: si algo falla se avisa.
- **Comanda de lo agregado**: `comandas.vistaPreviaAgregado(modelo)`, con encabezado
  "AGREGADO A LA ORDEN · PREPARAR SOLO ESTO" y solo los renglones nuevos y lo sumado,
  comparando la orden guardada contra la que se abrió. No entra al registro de impresiones.
- **Botones**: "Editar" y "Cobrar" separados en Pedidos, Cuentas e Historial; "Editar pedido"
  en el Cobro. En el Cobro, una orden servida ya no deja restar ni quitar (sí agregar).
- **Márgenes**: la hoja ya no centra 48 mm en 58 mm; el contenido va pegado a la izquierda
  (`PAPEL.margenMm`), sin relleno arriba, y el logo mide 36 mm. Pendiente: confirmarlo en papel.
- **Barra plegada**: muestra `img/logo-icono.png` (la "C" del favicon, recortada a 96 px) en
  lugar de la letra.
- Rutas a `?v=2026-12-12d`.

Verificado en el navegador con escrituras simuladas (no salió nada a la base): orden #49 en
preparación (se quitó un renglón, se agregaron un agua y una gordita: DELETE, dos POST de
renglones y uno de modificadores en el paquete existente, PATCH del total; la comanda trae
solo lo agregado); orden #46 lista (no deja restar ni quitar lo existente; sumar uno manda
PATCH de cantidad y `estado_preparacion: pendiente`); Cobro de la #46 sin botones de restar
ni quitar; enlaces de Editar en Pedidos; icono de la barra plegada. No verificado: guardar de
verdad y la impresión física.

## 2026-12-12 — Decisión: el cobro sigue pudiendo agregar productos

El usuario decidió no quitar el catálogo del cobro: al pagar, el cliente puede pedir algo rápido
(un postre). Lo que se agrega ahí no sale en comanda de "agregado"; para eso está "Editar".

## 2026-12-12 — Paso 2 (3b) hecho: descartar paquete en el cobro

- Botón de descartar en la cabecera de cada paquete del cobro. Aparece solo si ningún renglón
  está pagado y la orden no está servida ni lista (la misma regla que quitar un producto).
- Confirma si el paquete tiene productos. `datos.descartarPaquete` borra los renglones sin pagar,
  cuenta lo que quedó y solo entonces borra el paquete. `orden_items.paquete_id` es
  `on delete set null`: borrar un paquete con un renglón que otro cajero acaba de cobrar lo
  dejaría sin paquete y fuera de la vista. En ese caso avisa y el paquete se queda.
- Si era el último, se crea uno vacío y se recalcula el total. El paquete nuevo toma el número
  más alto + 1, para no repetir un nombre que ya existe.
- Rutas en `?v=2026-12-12e`.

Verificado con las escrituras bloqueadas:
- **#51 (pendiente):** muestra el botón y confirma con el número de productos y el importe.
- **Con el DELETE simulado** (los renglones seguían en la base), no borra el paquete y avisa.
- **Simulando que se borraron:** manda el DELETE de renglones sin pagar, el conteo, el DELETE del
  paquete, el POST de "Paquete 1" y el PATCH del total.
- **#46 (lista):** no muestra el botón.

No verificado: el borrado real (escribe en la base) y el caso de un renglón pagado, porque no hay
órdenes abiertas con pagos parciales.

## 2026-12-12 — Cuenta pagada que no se cerraba (prueba del usuario, orden #52)

Qué pasó: el usuario cobró el Paquete 2 y descartó el Paquete 1. Todo lo que quedaba estaba
pagado, pero la cuenta siguió abierta, porque solo `cobrar_items` la cierra y ya no había nada
que cobrar. Siguió saliendo en Pedidos con "Cobrar", y el cobro no dejaba hacer nada. Para
cerrarla agregó un producto de $14 y lo cobró. La #52 quedó cerrada con $31 en tarjeta y $14 en
efectivo.

Corrección:
- `sql/06_fn_cerrar_orden_pagada.sql` (RPC `cerrar_orden_pagada`, security definer). Cierra igual
  que `cobrar_items`, y solo si la orden está abierta, tiene renglones y todos están pagados.
  Una orden sin renglones no la cierra: eso sería una cancelación.
- **Cobro:** llama a esa RPC después de descartar un paquete, después de quitar un producto y al
  abrir una cuenta que ya quedó toda pagada. Si se cierra, sale el ticket igual que al terminar
  de cobrar.
- **Editar pedido:** si al guardar solo quedó lo pagado, cierra la cuenta, avisa que el ticket se
  imprime desde Historial y no regresa al cobro.
- Rutas en `?v=2026-12-12f`. El rollback `99` borra la función.

Verificado con las escrituras bloqueadas: la #51, simulando que todo estaba pagado, llama a
`cerrar_orden_pagada` al abrir el cobro y muestra el ticket "Cuenta cerrada". No verificado: la
RPC real (requiere que se ejecute el script 06) y el cierre desde Editar.

## 2026-12-12 — Cambio de mesa al editar un pedido

Pedido del usuario: un cliente a veces se cambia de mesa. Decidió que no salga papel para la
cocina.
- En la edición de un pedido para comer aquí, el selector de mesa queda habilitado; el tipo
  sigue fijo. Sin mesa no se guarda.
- Un cambio de mesa cuenta como cambio: pregunta al salir sin guardar.
- Si la mesa nueva ya tiene otra cuenta abierta, pide confirmar ("no se juntan").
- `mesa_id` va en el mismo PATCH que los datos de la orden. Si se guardó, la comanda de lo
  agregado y el regreso a Cuentas usan la mesa nueva.
- Rutas en `?v=2026-12-12g`.

Verificado con las escrituras bloqueadas: la #46 (Mesa 3) abre con la mesa habilitada y el tipo
bloqueado. Al pasarla a la Mesa 4, simulando que está ocupada, pide confirmar, manda el PATCH con
`mesa_id` de la Mesa 4, avisa "ahora en la Mesa 4" y regresa a Cuentas de la Mesa 4. La consola
no marcó errores. No verificado: el guardado real.

## Estado BD

Ejecutados por el usuario el 2026-12-12: `01`, `02`, `03`, `04` y `05`. Comprobado con
consultas de solo lectura: check con `servido`; `folio` 1-49 sin nulos, identity, único,
secuencia en 49 y `USAGE` para `anon`; 4 subcategorías con 6 jugos, 4 aguas, 8 refrescos y 5
especiales; ninguna bebida activa en Bebidas. `99` sin ejecutar.

Ejecutado por el usuario el 2026-12-12: `06`. Comprobado con consultas de solo lectura:
`cerrar_orden_pagada` existe con `EXECUTE` para `anon`. Según el usuario, en su prueba todo
funcionó bien.

## 2026-12-12 — Plan cerrado

El usuario confirmó en el chat que hizo las pruebas pendientes y que todo salió bien: guardar
una edición con su comanda de lo agregado, cambiar de mesa al editar, descartar un paquete en el
cobro, la impresión sin diálogo y los márgenes del ticket en papel. Con eso quedan hechos los
ocho pasos.

Sin ejecutar y sin necesidad de ejecutarlo: `99_rollback_ajustes_operacion.sql`.
