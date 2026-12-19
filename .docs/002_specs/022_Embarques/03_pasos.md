# 022 — Pasos

Tres fases. Cada una sirve sola y se puede usar en el negocio sin esperar a la siguiente: la
fase 1 resuelve lo que más duele (deudas y fechas), la 2 las existencias, la 3 el corte semanal.
Ningún paso empieza antes del paso 0.

## Paso 0 — Respuestas del dueño

Archivos: `01_spec.md` (preguntas), `04_avance.md`
Criterio de aceptación: las preguntas 1 a 9 tienen respuesta anotada en `04_avance.md` y la spec
y el impacto quedan corregidos donde la respuesta los cambie. La lista de proveedores reales
(pregunta 10) puede llegar después, antes del paso 4.

---

## Fase 1 — Proveedores y cuentas por pagar

### Paso 1 — Base de la fase 1

Archivos: `sql/01_proveedores.sql` (columnas nuevas), `sql/02_embarques.sql` (`embarques`,
`proveedor_movimientos`), `sql/03_funciones_cuenta.sql` (fecha de pago, próxima visita, estado de
cuenta, resumen), `sql/04_rpc_proveedores.sql` (alta, embarque, abono, cargo, con token, permiso
y retiro de caja), `sql/05_permisos.sql`, `sql/99_rollback.sql`.
Criterio de aceptación: con los scripts corridos, consultas de solo lectura muestran las tablas
con RLS, sin `GRANT` de escritura para `anon`, las funciones con `EXECUTE` solo donde
corresponde y los permisos nuevos en `permisos`. Casos de la fecha de pago (cada condición) y del
estado de cuenta (abono parcial, abono que cubre dos embarques, atraso) comprobados con
`select` sobre las funciones con datos de ejemplo en un `values (...)`, sin insertar.
Pendiente de ejecutar: `sql/01` a `05`.

### Paso 2 — Pantalla Proveedores

Archivos: `proveedores.html`, `js/pantallas/proveedores.js`, `js/core/datos.js`,
`js/core/shell.js`, `css/03-pantallas.css`
Criterio de aceptación: dar de alta un proveedor con cada forma de pago; la lista lo muestra
ordenado por urgencia con su insignia; el estado de cuenta se ve como la libreta con su saldo
acumulado.

### Paso 3 — Registrar embarques y abonos

Archivos: `embarques.html`, `js/pantallas/embarques.js`, `proveedores.js`, `datos.js`
Criterio de aceptación: un embarque a crédito propone la fecha de pago de su proveedor y sube el
saldo; un abono parcial lo baja y deja pendiente lo correcto; un pago con origen "caja" aparece
como retiro en la pantalla Caja y en el corte. El usuario crea los datos desde la app y se acuerda
cómo limpiarlos (guardrail 3).

### Paso 4 — Avisos y saldos iniciales

Archivos: `dashboard.js`, `proveedores.js`
Criterio de aceptación: la tarjeta del tablero cuenta bien atrasados, por vencer y "hoy viene";
el usuario captura los saldos de las libretas y cuadran con lo que dice el dueño.

**Al terminar la fase 1 el negocio ya puede dejar la libreta de cuentas.**

---

## Fase 2 — Existencias

### Paso 5 — Base de existencias

Archivos: `sql/06_insumos.sql`, `sql/07_disparadores_existencias.sql`,
`sql/08_rpc_existencias.sql`, `sql/09_vista_existencias.sql`, `sql/99_rollback.sql`
Criterio de aceptación: las columnas y la vista existen; los disparadores están creados y, sin
artículos ligados todavía, una orden nueva no deja movimientos (no rompe la captura).
Pendiente de ejecutar: `sql/06` a `09`.

### Paso 6 — Pantalla Existencias

Archivos: `existencias.html`, `js/pantallas/existencias.js`, `datos.js`, `shell.js`
Criterio de aceptación: dar de alta un artículo ligado a un producto, con unidad de compra y
piezas; ver "18 pz (1.5 paq)"; un conteo deja la existencia en el número contado con su
movimiento.

### Paso 7 — Descuento al vender e insignias

Archivos: `catalogo.js`, `tomar-orden.js`, `pos.js`, `embarques.js`
Criterio de aceptación: con un artículo de prueba, vender 2 baja 2, cancelar la orden los regresa,
un embarque con detalle sube las piezas; al llegar a 0 la captura dice "agotado" y deja vender.

### Paso 8 — Qué pedir

Archivos: `embarques.js` (o `proveedores.js`)
Criterio de aceptación: los cinco casos de la tabla de la spec §7 dan el sugerido esperado; el
detalle del embarque aparece lleno con el sugerido; la lista se puede copiar para WhatsApp.

---

## Fase 3 — La semana

### Paso 9 — Pantalla Semana

Archivos: `sql/10_rpc_semana.sql`, `semana.html`, `js/pantallas/semana.js`, `datos.js`,
`shell.js`, `comanda.js` (impresión 58 mm, si se reusa)
Criterio de aceptación: con una semana de cortes, lo vendido coincide con la suma de los cortes;
lo pagado con los abonos; lo por pagar con los vencimientos de la semana siguiente más lo
atrasado. Se imprime en la térmica.
Pendiente de ejecutar: `sql/10`.

### Paso 10 — Cierre del plan

Archivos: `.docs/001_arquitectura/` (mapa, esquema, reglas, decisiones), `AGENTS.md`,
`04_avance.md`, `.docs/002_specs/README.md`
Criterio de aceptación: la documentación dice cómo quedó; lo que se propone para `MEMORY.md` se
le presenta al usuario.
