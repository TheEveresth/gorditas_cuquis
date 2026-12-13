# 017 — Pasos

Los scripts de `sql/` **los ejecuta el usuario**, no el agente. El código de cada paso se
escribe cuando sus scripts ya corrieron, para poder probarlo de verdad. Toda prueba que guarde
algo la hace el usuario desde la app y queda en producción: se anota qué quedó.

---

## Paso 1 — Base: sesiones, bitácora y funciones

Archivos: `sql/01` a `sql/04`, en orden.
Criterio de aceptación: después de correrlos, con consultas de solo lectura:
- existen `sesiones_empleado` y `bitacora_catalogos`, con RLS y **sin** privilegios para `anon`;
- `anon` tiene `EXECUTE` en `iniciar_sesion`, `cerrar_sesion`, `nombres_empleados`, las siete
  `admin_*` de catálogos y las dos de empleados; **no** en `admin_de_sesion`;
- la consulta del final de cada script devuelve lo que dice su encabezado.

Pendiente de ejecutar: `sql/01` a `sql/04`.

## Paso 2 — Entrar con sesión verificada

Archivos: `js/core/datos.js`, `js/pantallas/index.js`, `js/core/sesion.js`, `js/core/shell.js`,
rutas `?v=` de todos los `.html`.

- El login llama a `iniciar_sesion`; en `localStorage` quedan el empleado, su rol y el token.
- Una sesión guardada sin token (de antes del cambio) regresa al login.
- "Cerrar sesión" llama a `cerrar_sesion` antes de borrar `localStorage` (si falla, sale igual).
- `sesion.js` expone `esAdmin()`. El menú muestra "Catálogos" y "Empleados" solo a un admin.

Criterio de aceptación: el usuario entra y ve las dos opciones nuevas; en `sesiones_empleado`
queda una fila suya sin `cerrada_at`. Al salir, esa fila tiene `cerrada_at`. Las demás pantallas
funcionan igual que antes.

## Paso 3 — Catálogos: Productos (hecho y probado por el usuario 2026-12-12)

Archivos: `catalogos.html`, `js/pantallas/catalogos.js`, `js/core/datos.js`,
`css/03-pantallas.css`.

- Pestañas: Productos, Categorías, Gordita, Mesas. Si quien entra no es admin, la pantalla dice
  que no tiene acceso y no pinta nada más.
- Productos: tabla con nombre, categoría, precio, precio empleado y estado; búsqueda, filtro por
  categoría y "mostrar inactivos". "Nuevo producto" y "Editar" abren un diálogo; activar o
  desactivar se confirma.
- Los guardados van dentro de `ui.ocupado`; el error de la base se muestra tal cual.
- Si la base responde que la sesión venció, avisa y manda al login.

Criterio de aceptación: el usuario da de alta un producto, le cambia el precio y lo desactiva.
En `bitacora_catalogos` quedan tres filas (`alta`, `cambio`, `cambio`) con su nombre; el producto
aparece y desaparece del catálogo de Nueva orden. Queda un producto inactivo de prueba.

## Paso 4 — Catálogos: Categorías y Mesas (hecho 2026-12-12)

Archivos: los del paso 3.

- Categorías: tabla con su principal (si es subcategoría), cuántos productos activos tiene y
  estado; alta, renombrar, cambiar de principal y activar o desactivar.
- Mesas: número, nombre y estado; alta, editar, activar o desactivar.

Criterio de aceptación: desactivar una categoría con productos activos y una mesa con cuenta
abierta muestran el error de la base y no cambian nada. Una mesa nueva aparece en Mesas y en el
selector de Nueva orden.

## Paso 5 — Catálogos: Gordita (guisos, tortillas, extras, combinada y parejas) (hecho 2026-12-12)

Archivos: los del paso 3.

- Una tabla por grupo, con nombre, precio adicional y estado; alta, editar, activar o desactivar.
- El precio de la combinada del grupo de guisos, editable.
- Parejas sin comisión: lista con su motivo; agregar (dos guisos y un motivo) y quitar.

Criterio de aceptación: un guiso nuevo con precio $0 sale en el panel de la gordita de Nueva
orden; desactivar la última tortilla activa da error; agregar una pareja hace que esos dos
guisos juntos cuesten el precio base en Nueva orden, y quitarla la vuelve combinada.

## Paso 6 — Empleados (hecho 2026-12-12; lo rehace el plan 018)

> Reemplazado: la contraseña y el rol pasan a Usuarios en el plan 018 (pasos 3 y 4). Empleados
> queda como el personal. Su criterio de aceptación se prueba allá.

Archivos: `empleados.html`, `js/pantallas/empleados.js`, `js/core/datos.js`,
`css/03-pantallas.css`.

- Tabla (de `admin_listar_empleados`) con número, nombre, teléfono, rol, sueldo y estado.
- Alta con contraseña inicial (y su confirmación); editar sin tocar la contraseña; "Nueva
  contraseña" aparte; activar o desactivar.
- Teléfono con las mismas reglas que el de la orden (solo dígitos, máximo 10).

Criterio de aceptación: el usuario da de alta un cajero de prueba, entra con él (no ve
Catálogos ni Empleados; si abre `catalogos.html` a mano, cualquier guardado lo rechaza la base),
vuelve como admin, le cambia la contraseña y lo desactiva; con el cajero desactivado ya no se
puede entrar. Intentar desactivarse a sí mismo da error. Queda un empleado inactivo de prueba.

## Paso 7 — Nombres de empleados en el corte y el Historial (hecho 2026-12-12)

Archivos: `js/core/datos.js`, `js/pantallas/caja.js`, `js/pantallas/historial.js` y la impresión
del corte.

- `datos.nombresEmpleados()` (RPC `nombres_empleados`) una vez por pantalla; quien abrió y
  cerró la caja, quien cobró, quien pidió y quien autorizó una cancelación salen con su nombre.

Criterio de aceptación: con el cajero de prueba del paso 6 como autor de algo (o con datos que
ya existan), el corte anterior y el detalle de una orden muestran el nombre y no el id.

## Paso 8 — Cierre (hecho 2026-12-12 con el 08 del 018)

Archivos: `sql/05_rls_quitar_login_viejo.sql` (se escribe aquí), `esquema-bd.md`,
`mapa-sistema.md`, `decisiones.md` (propuesta), `reglas-negocio.md` (si cambió alguna regla),
`AGENTS.md` (estructura: las dos pantallas nuevas), `MEMORY.md` (propuesta).

Criterio de aceptación: con `05` corrido, `login_empleado` ya no es ejecutable por `anon` y el
login sigue funcionando. Los documentos describen las pantallas, tablas y funciones nuevas.
