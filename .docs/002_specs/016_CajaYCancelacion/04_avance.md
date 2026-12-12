# 016 — Avance

## 2026-12-12 — Plan y decisiones

Decisiones del usuario:
- **Cobro sin caja abierta:** se bloquea. Tomar órdenes sí se puede.
- **Cancelar con pagos:** no. Solo pedidos sin nada cobrado; con pagos, se quita lo pendiente y la
  cuenta se cierra sola.
- **Permisos:** cancelar, solo un admin (un cajero cancela con la autorización de un admin);
  abrir caja y hacer el corte, cajero o admin.
- **Motivo de la cancelación:** se elige de una lista; "Otro" exige texto.
- **Orden de trabajo:** caja y corte, pago dividido y cancelación. Después, los catálogos de
  administración. No se sube a producción hasta tener catálogos, reportes, proveedores y
  nómina.

Referencia que dio el usuario: la pantalla de corte del sistema anterior (folio, fecha de
inicio, usuario, fondo inicial, entradas, retiros, saldo final, fondo de caja).

Escritos `sql/01` a `05` y `99`. Ninguno ejecutado. El script `06` (quitar el cobro viejo y el
`INSERT` directo en `pagos_venta`) se escribe en el paso 5.

## 2026-12-12 — Paso 1 hecho (scripts ejecutados)

El usuario ejecutó `01` a `05`. Comprobado con consultas de solo lectura:
- las dos tablas existen, con RLS, su política de `select` y solo `SELECT` para `anon`;
- las 8 columnas nuevas están en `pagos_venta` y `ordenes`;
- las 5 funciones tienen `EXECUTE` para `anon`;
- `cortes_caja` está vacía.

## 2026-12-12 — Paso 2 hecho: pantalla Caja

- `caja.html` y `js/pantallas/caja.js` (nuevos), con "Caja" en el menú.
- **Sin caja abierta:** el formulario del fondo inicial (acepta $0.00).
- **Con caja abierta:** quién la abrió y cuándo, y lo cobrado en efectivo y con tarjeta. Las
  entradas y retiros se muestran en una tabla y se registran en un diálogo con monto y motivo
  obligatorios.
- **Corte a ciegas:** mientras la caja está abierta no se muestra cuánto debería haber. Al
  hacer el corte se pide el contado (y notas), avisa si hay cuentas abiertas, y luego muestra el
  corte que calculó la base, con "Imprimir corte" en 58 mm. Los últimos 20 cortes se pueden
  ver y reimprimir.
- **Panel:** muestra un aviso cuando la caja está cerrada.
- `datos.js` tiene las operaciones nuevas: `cajaAbierta`, `movimientosDeCaja`, `cortesCerrados`,
  `abrirCaja`, `registrarMovimientoCaja` y `cerrarCaja`.
- Rutas en `?v=2026-12-12i`.

**Limitación:** `empleados` no es legible desde el navegador. El nombre de quien abrió o cerró
solo sale si es quien tiene la sesión. Se resuelve con el catálogo de empleados.

**Pendiente menor:** los mensajes de error de las RPC del plan (por ejemplo, "La caja no esta
abierta") salen sin acentos en los avisos. Se corrige con `create or replace` en el script `06`.

Verificado en el navegador, simulando las RPC:
- **Panel:** muestra el aviso real de caja cerrada.
- **Abrir:** sin fondo, pide el monto; con $500 llama a `abrir_caja` y la pantalla pasa a "caja
  abierta".
- **Retiro:** sin motivo, avisa; con motivo llama a `registrar_movimiento_caja` y lo pinta en la
  tabla.
- **Corte:** avisa de 1 cuenta abierta real; con $510 contados llama a `cerrar_caja` y muestra
  "Faltan $10.00" y el corte en 32 columnas. Al continuar, la caja queda cerrada y el corte #1
  sale en "Cortes anteriores".
- **Caja que abrió otro empleado:** no muestra nombre, y las entradas y retiros netos negativos
  se ven como "−$30.00".
- La consola no marcó errores.

No verificado: las RPC reales (escriben en la base) y la impresión física.

## 2026-12-12 — Paso 3 hecho: cobro con caja abierta y pago dividido

- **Cobro sin caja abierta:** muestra un aviso con "Abrir caja" (un diálogo con el fondo, sin
  salir del cobro) y el botón de cobrar queda deshabilitado. Si la caja se cierra mientras se
  cobra, la base rechaza el cobro y el aviso vuelve a aparecer.
- **Método "Dividir":** el cajero anota cuánto va en efectivo; el resto se muestra como tarjeta.
  Lo recibido y el cambio aplican solo a la parte en efectivo.
- **Validaciones:** el efectivo debe ser mayor a $0 y menor al total, y lo recibido debe
  alcanzar para la parte en efectivo.
- **RPC nueva:** el cobro usa `cobrar_items_pagos` (`datos.cobrarItemsPagos`). Manda uno o dos
  pagos; la base valida que sumen su total. `cobrar_items` ya no se usa en el código.
- **Ticket:** cada pago en efectivo imprime lo recibido y el cambio guardados, también al
  reimprimir. En pagos viejos se sigue usando lo que pasa quien acaba de cobrar.
- Rutas en `?v=2026-12-12j`.

Verificado en el navegador con la orden #46 ($172), simulando las RPC:
- **Caja cerrada (simulada):** el aviso sale y el cobro queda deshabilitado. Abrir sin fondo
  avisa; con $300 llama a `abrir_caja` y el cobro se habilita.
- **Dividir:**
  - sin monto en efectivo, avisa;
  - con $100 en efectivo, muestra $72 en tarjeta;
  - con $50 recibidos, avisa que no alcanza;
  - con $200 recibidos, muestra $100 de cambio y manda `[{efectivo 100, recibido 200}, {tarjeta 72}]`.
- **Pagos completos:** solo tarjeta manda `[{tarjeta 172}]`; solo efectivo manda
  `[{efectivo 172, recibido 200}]`.
- **Ticket:** con pagos guardados muestra "Recibido $200.00 / Cambio $100.00" debajo del
  efectivo e ignora lo que se le pasa a mano.
- La consola no marcó errores.

Mientras se probaba, la base ya tenía una caja real abierta: el usuario abrió el corte #1 con
$500. El cobro la detectó bien.

No verificado: un cobro real (escribe en la base) ni que el corte sume esos pagos.

## 2026-12-12 — Prueba real del cobro y el corte

El usuario cobró una cuenta dividida y cerró el corte #1. Leído en la base:
- **Pagos:** $72 en efectivo (recibido $100, cambio $28) y $100 con tarjeta, los dos con su
  `corte_id`.
- **Corte:** fondo $500, esperado $572, contado $172, faltan $400. El contado coincide con el
  total vendido, no con lo que había en la caja; las notas dicen que fue un corte de prueba.

Ajustes después de la prueba:
- El corte impreso agrega el bloque "VENTAS DEL CORTE" con ventas en efectivo, con tarjeta y
  el total (lo pidió el usuario).
- Los retiros en cero ya no salen como "-$0.00".
- El campo del corte ahora dice "Efectivo en caja (con el fondo)", y la ayuda aclara que lo
  cobrado con tarjeta no se cuenta.
- Rutas en `?v=2026-12-12k`.

## 2026-12-12 — Paso 4 hecho: cancelar un pedido

- `js/core/cancelacion.js` (nuevo, `cancelaciones`) tiene el diálogo compartido:
  - el motivo se elige de la lista; con "Otro", el detalle es obligatorio;
  - pide el número y la contraseña del administrador; el número de quien tiene la sesión ya
    viene escrito;
  - si la base rechaza la contraseña, la borra y muestra el motivo dentro del diálogo.
- **Dónde aparece "Cancelar":** en Pedidos (botón X en la tarjeta), en Cuentas (X en la fila) y
  en el detalle del Historial ("Cancelar pedido"), solo si el pedido está abierto y no tiene
  nada pagado. La base lo vuelve a revisar.
- **Historial:** un pedido cancelado muestra su motivo y detalle, y quién lo pidió y quién lo
  autorizó si es quien tiene la sesión. Ya no dice "cobrada" en la fecha de un cancelado.
- `datos.js`:
  - nueva `cancelarOrden`;
  - `pagado` en los renglones de Pedidos y Cuentas;
  - las columnas de la cancelación en el Historial.
- Rutas en `?v=2026-12-12l`.

Verificado en el navegador, simulando la RPC (no había pedidos abiertos reales):
- **Pedidos:** de dos pedidos, solo el que no tiene pagos ofrece cancelar.
- **Validaciones del diálogo:**
  - sin motivo, avisa;
  - con "Otro" sin texto, avisa;
  - sin número o sin contraseña, avisa;
  - con la contraseña rechazada, muestra el mensaje de la base, borra la contraseña y deja el
    foco en ella;
  - con la contraseña buena, manda `cancelar_orden` con el motivo, el detalle y los datos del
    admin, cierra el diálogo y la tarjeta desaparece.
- **Cuentas:** solo la cuenta sin pagos tiene X. Cancelar no abre el cobro y la tabla se
  actualiza.
- **Historial:** carga los datos reales con las columnas nuevas sin errores, y el bloque de
  cancelada se pinta bien.

No verificado: la RPC real (escribe en la base).

## 2026-12-12 — Prueba real de la cancelación y script 06

El usuario canceló el pedido #53 desde la app. En la base quedó `cancelada`, con motivo
`error_captura`, el detalle "Pruebas de cancelacion", la misma persona como quien la pidió y
quien la autorizó, y 0 pagos.

Escrito `sql/06_rls_cerrar_cobro_viejo.sql`, sin ejecutar:
- quita la política "insert pagos" y el `INSERT` de `anon` en `pagos_venta`;
- revoca el `cobrar_items` viejo (no lo borra);
- vuelve a crear las 5 funciones del plan con los mensajes acentuados. Los cuerpos se copiaron
  de `03` a `05` y solo cambian los textos.

Su consulta final no devuelve filas si todo quedó bien. El `99` ahora deshace también el `06`.

En el código se quitó `datos.cobrarItems`. Antes se comprobó que nada en `js/` lo llama, ni
escribe directo en `pagos_venta`.

## 2026-12-12 — Paso 5 hecho; plan cerrado

Todos los pasos quedaron hechos y probados por el usuario con datos reales: corte #1, un cobro
dividido y la cancelación del pedido #53.

Queda para otros planes:
- los nombres de empleados en el corte y en el Historial (con el catálogo de empleados);
- los reportes de cortes por periodo (con los reporteadores).

Después del cierre, el usuario imprimió un corte en la térmica de 58 mm y salió bien.

## Estado BD

Ejecutados por el usuario el 2026-12-12: `01`, `02`, `03`, `04`, `05` y `06`. `99` sin
ejecutar.

Comprobado el `06` con consultas de solo lectura:
- `anon` ya no tiene `INSERT` en `pagos_venta` y la única política que queda es la de `select`;
- `anon` ya no ejecuta el `cobrar_items` viejo;
- las 5 funciones del plan y `cerrar_orden_pagada` tienen `EXECUTE`;
- las 5 funciones tienen los mensajes con acentos.
