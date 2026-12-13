# 017 — Avance

## 2026-12-12 — Plan escrito

Spec, impacto, pasos y los scripts `01` a `04` y `99`, a partir de la base revisada en solo
lectura ese día. Propuesta pendiente de aprobar por el usuario: la sesión con token verificada
por la base (`02_impacto.md`), que obliga a entrar de nuevo una vez al desplegar el paso 2.

## 2026-12-12 — Diseño aprobado

El usuario aprobó en el chat la sesión con token verificada por la base y el plan como está
escrito. Los scripts `01` a `04` los ejecuta el usuario; el código del paso 2 se escribe cuando
hayan corrido.

## 2026-12-12 — Paso 2 hecho: entrar con sesión verificada

- `datos.login` llama a `iniciar_sesion`; lo guardado en `localStorage.empleado` trae además
  `rol`, `token` y `expira_at`. `datos.cerrarSesion(token)` llama a `cerrar_sesion` sin avisar si
  falla.
- `sesion.js`: una sesión sin token o vencida se borra y regresa al login. `esAdmin()` dice si el
  rol es `admin`. `cerrarSesion()` invalida el token antes de borrar `localStorage`.
- `shell.js`: un enlace con `soloAdmin: true` no se pinta para un cajero, y un grupo sin enlaces
  visibles tampoco.
- Rutas en `?v=2026-12-12n`.

Cambio al plan: "Catálogos" y "Empleados" **no** se agregan al menú en este paso, porque el menú
solo lista pantallas que existen (skill `pantalla-cuquis`). Entran como `soloAdmin` en los pasos
3 y 6.

Verificado en el navegador, con las llamadas a la base simuladas (no se escribió nada; en la
base, `sesiones_empleado` y `bitacora_catalogos` siguen en 0):
- una sesión guardada a la antigua (sin token) al abrir el Panel se borra y regresa al login;
- el login, con la respuesta de `iniciar_sesion` simulada, guarda rol, token y vencimiento y
  entra al Panel, que carga sin errores en la consola; `esAdmin()` da `true`;
- "Cerrar sesión" llama a `cerrar_sesion` con el token y borra `empleado` y `mesa`;
- una sesión vencida al abrir Mesas regresa al login.

No verificado: el login real (necesita tu contraseña) y que la fila de `sesiones_empleado` se
cree y se cierre. Lo prueba el usuario: entrar, salir y revisar la tabla.

## 2026-12-12 — Paso 3 hecho: Catálogos, pestaña Productos

- `catalogos.html` y `js/pantallas/catalogos.js`. Solo pinta algo para un admin; a un cajero le
  dice que no tiene acceso. Por ahora la única pestaña es Productos: las demás se agregan con su
  paso, para no dejar pestañas vacías.
- Tabla con nombre, categoría ("Bebidas › Jugos"), precio, precio empleado y estado; búsqueda sin
  acentos, filtro por categoría (una principal incluye sus subcategorías) y por estado (activos,
  inactivos, todos).
- Diálogo de alta y cambio. En un alta, el precio para empleado arranca igual al de venta. La
  gordita avisa que su precio es el base. Activar o desactivar pide confirmación.
- `datos.productosAdmin()`, `datos.categoriasAdmin()` y `datos.adminGuardarProducto(token, p)`;
  la función `rpcAdmin` devuelve `{ id }` o `{ error, sesionVencida }`. El error de la base sale
  dentro del diálogo; si la sesión venció, avisa y manda al login.
- Menú: grupo "Administración" con "Catálogos" (`soloAdmin`). Icono nuevo `etiqueta` en `ui.js`.
- Estilos en `css/03-pantallas.css` (bloque CATÁLOGOS). Rutas en `?v=2026-12-12p`.

Verificado en el navegador con las lecturas reales y las escrituras simuladas (en la base siguen
45 productos, 42 activos, y la bitácora en 0):
- lista: 42 activos, 3 inactivos, 45 en total, 23 en Bebidas y 1 al buscar "jamaica",
  igual que la base;
- alta: valida nombre vacío y precio negativo; manda `admin_guardar_producto` con `p_id` nulo, el
  nombre sin espacios de más y el token;
- edición de Café: abre con sus datos; con un error de la base el diálogo sigue abierto y lo
  muestra;
- desactivar Churro: confirma y manda el mismo producto con `p_activo = false`;
- sesión vencida: avisa, cierra la sesión y regresa al login;
- como cajero: sin grupo Administración en el menú y la pantalla dice que no tiene acceso;
- a 375 px los filtros van uno debajo del otro y la tabla se desplaza dentro de su panel.

No verificado: el guardado real y la bitácora (los prueba el usuario, ver el criterio del paso).
Visto de paso: en un teléfono el documento queda más ancho que la pantalla tanto en Catálogos
como en Historial (ya pasaba en Historial); en la PC de caja no se nota. (Resuelto después: ver
"Ajuste del paso 5".)

## 2026-12-12 — Pruebas reales del usuario (pasos 2 y 3)

Comprobado con consultas de solo lectura: hay una sesión en `sesiones_empleado` (abierta, vence
a las 16 h) y 5 filas en `bitacora_catalogos`, todas a nombre del admin que entró:
- cambio de precio de Café y de Té, de $17.00 a $20.00 (cambios reales del negocio);
- "Pru Alta Producto" ($25.00): alta, desactivado y vuelto a activar. **Queda activo en
  producción**: el usuario decide si lo desactiva desde Catálogos.

No comprobado todavía: que salir cierre la sesión (`cerrada_at` sigue nulo porque no ha salido).

## 2026-12-12 — Paso 4 hecho: Categorías y Mesas

- Pestañas Productos, Categorías y Mesas (`role=tablist`, flechas para moverse). Mesas se carga
  la primera vez que se abre.
- Categorías: el árbol (cada principal y debajo sus subcategorías con sangría), de qué cuelga,
  cuántos productos activos tiene y estado; filtro por estado. Diálogo con nombre y "Cuelga de"
  (solo principales activas, nunca ella misma); si tiene subcategorías, el selector se bloquea.
- Mesas: número, nombre, insignia "Cuenta abierta" y estado; filtro por estado. En un alta
  propone el número que sigue; si el nombre es el de por defecto ("Mesa N") el campo queda vacío
  para que siga al número si este cambia.
- `datos.adminGuardarCategoria`, `datos.mesasAdmin` (trae solo las órdenes abiertas embebidas) y
  `datos.adminGuardarMesa`. Activar o desactivar comparten `confirmarActivo`; el error de la base
  sale en un aviso y no cambia nada.
- Rutas en `?v=2026-12-12q`.

Verificado en el navegador con lecturas reales y escrituras simuladas:
- Categorías: 10, con los mismos conteos de productos activos que la base (Bebidas 0, Postres 9…);
- Bebidas (con hijas): el selector de "Cuelga de" bloqueado y con aviso;
- editar Aguas: manda el nombre sin espacios de más y su principal; alta vacía no llama a la base;
  nombre repetido muestra el error de la base dentro del diálogo;
- desactivar Postres con el error de la base: aviso con el mensaje y la fila sigue activa;
- Mesas: las 4 de la base; ninguna trae órdenes embebidas (no hay cuentas abiertas, y las
  cerradas no se cuelan); número 0 no llama a la base; alta de la 5 manda nombre nulo;
  renombrar la 2 a "Terraza"; una mesa con cuenta abierta (simulada) muestra la insignia y al
  desactivarla sale el error de la base.

No verificado: el guardado real, y que una mesa nueva salga en Mesas y en Nueva orden (criterio
del paso; lo prueba el usuario).

## 2026-12-12 — Paso 5 hecho: Gordita

- Pestaña Gordita (entre Categorías y Mesas), cargada la primera vez que se abre: un panel por
  grupo (Tortillas, Guisos, Extras) con su regla en palabras ("Se eligen de 1 a 3 por
  gordita"), cuántas están en venta y la tabla de nombre, precio adicional y estado. Alta,
  editar, activar o desactivar; el grupo no se elige, sale del panel donde se pulsó "Agregar".
- Guisos: renglón del precio de la combinada con "Cambiar precio" (diálogo propio; no acepta
  cero). Solo aparece en un grupo con `precio_combinada > 0`.
- Parejas sin comisión: tabla con los dos guisos y el motivo; "Agregar pareja" (dos guisos
  activos distintos y el motivo) y "Quitar" con confirmación.
- `datos.gorditaAdmin()`, `adminGuardarModificador`, `adminGuardarPrecioCombinada`,
  `adminAgregarPareja` y `adminQuitarPareja`. `confirmarActivo` acepta `femenino` para el aviso.
- Rutas en `?v=2026-12-12r`.

Verificado en el navegador con lecturas reales y escrituras simuladas (la base no cambió: 19
opciones, 6 parejas, combinada $2):
- grupos, opciones, precios y las 6 parejas iguales a la base;
- alta de guiso: precio inicial $0.00, manda el grupo `guiso` y el nombre limpio;
- desactivar Maíz con el error de la base (última tortilla): aviso y sigue activo;
- combinada: rechaza $0 sin llamar a la base y manda $3 al grupo `guiso`;
- pareja: rechaza el mismo guiso dos veces y sin motivo; "Esa pareja ya existe" sale en el
  diálogo; quitar confirma con los nombres y manda los dos ids;
- a 375 px los botones van debajo del título y las pestañas se desplazan de lado.

No verificado: el guardado real ni el efecto en el precio de Nueva orden (criterio del paso; lo
prueba el usuario).

Visto en la base: el usuario dio de alta las mesas 5 y 6 al probar el paso 4 (bitácora en 7).

## 2026-12-12 — Ajuste del paso 5: la página crecía en blanco y subpestañas en Gordita

Lo reportó el usuario: en Gordita, al terminar los listados la página seguía con espacio vacío
y la barra lateral se iba hacia arriba.

- Causa: los `.sr-only` ("Acciones" en el encabezado de cada tabla) son `position: absolute`
  sin ancestro posicionado; se medían contra el documento y no contra `.page`, que es lo que se
  desplaza. El último quedaba en 1906 px y estiraba el documento (935 px de ventana). Es la
  misma causa del desborde en teléfono que se había visto de paso en Historial.
- Arreglo: `.page { position: relative; }` en `css/01-base.css`. Toca todas las pantallas.
- Gordita en subpestañas (`chips chips-sub`, como las subcategorías de Nueva orden): Tortillas,
  Guisos, Extras y Parejas sin comisión, con su conteo; abre en Guisos y conserva la elegida al
  recargar los datos.
- Rutas en `?v=2026-12-12s`.

Verificado en el navegador: el documento mide lo mismo que la ventana en Catálogos (todas las
pestañas y subpestañas), Historial y Caja; Historial a 375 px ya no se desborda a lo ancho;
cada subpestaña muestra solo su sección y la elegida se conserva tras recargar.

## 2026-12-12 — Filtros fijos: solo se desplazan las listas

Lo pidió el usuario: al bajar por una lista larga se perdían los filtros y los botones de alta.

- Desde 761 px de ancho, `main.page.catalogos-pagina` ya no se desplaza: pestañas, filtros,
  conteo y botones quedan fijos y se desplaza solo la tabla (`.tabla-contenedor`), con el
  encabezado pegado arriba (`position: sticky`). Una lista corta no estira el panel.
- En el teléfono (760 px o menos) se queda como antes, desplazando la página entera: la altura
  no alcanza para dejar fijo todo lo de arriba.
- Las reglas llevan `:not(.oculto)` porque pesan más que `.oculto`; las pestañas van con
  `flex: none` para que la columna no las aplaste.
- Rutas en `?v=2026-12-12t`.

Verificado en el navegador a 1549×935 y 800×600: la página no se desplaza en ninguna pestaña ni
subpestaña; al bajar 600 px en Productos el buscador sigue en su lugar y el encabezado de la
tabla queda pegado arriba; Extras (1 renglón) deja el panel a su medida; las pestañas no
muestran barra. A 375 px la página se desplaza completa y no se desborda a lo ancho.

## 2026-12-12 — Paso 6 hecho: Empleados

- `empleados.html` + `js/pantallas/empleados.js`, enlace "Empleados" (icono `usuario`,
  `soloAdmin`) en el grupo Administración. Usa el acomodo de Catálogos (`catalogos-pagina`:
  filtros fijos, solo la tabla se desplaza) y sus clases de tabla; `.empleados-filtros` en
  `03-pantallas.css` para buscador y estado.
- Tabla: número, nombre (insignia "Tú" en el propio), teléfono, rol, sueldo semanal y estado;
  busca por nombre (sin acentos) o número; filtro por estado.
- Alta con contraseña inicial y su confirmación (mínimo 4); editar sin tocar la contraseña;
  "Contraseña" aparte (manda los datos que ya tiene más la nueva); activar o desactivar con
  confirmación. Número de empleado y teléfono solo dígitos, máximo 10, como el teléfono de la
  orden (el teléfono es opcional y puede ser más corto: la base acepta de 1 a 10).
- `datos.adminListarEmpleados(token)` devuelve `{ lista }` o `{ error, sesionVencida }`;
  `datos.adminGuardarEmpleado(token, e)` va por `rpcAdmin`.
- Rutas en `?v=2026-12-12u`.

Verificado en el navegador con las RPC simuladas (la página se cargó con `db.rpc` reemplazado
antes de su script, para no llamar a la base con un token falso):
- la lista pide `admin_listar_empleados` con el token; activos 2 de 3; buscar "jose" encuentra a
  "José"; buscar "2001" por número;
- alta: limpia letras del número y guiones del teléfono; rechaza contraseña corta y las que no
  coinciden sin llamar a la base; manda nombre limpio, rol, sueldo y contraseña;
- editar: sin campos de contraseña y manda `p_password` nulo; cambio de rol a admin;
- contraseña nueva: manda los mismos datos y la contraseña;
- desactivarse a sí mismo con el error de la base: aviso y sigue activo; número repetido: el
  error queda en el diálogo;
- sesión vencida: avisa, llama `cerrar_sesion` y regresa al login;
- como cajero: sin Catálogos ni Empleados en el menú, mensaje de sin acceso y ninguna llamada.
Los errores "already declared" de la consola salen del arnés de prueba, no de la pantalla.

No verificado: el guardado real (criterio del paso; lo prueba el usuario). La prueba deja en
producción un empleado de prueba, inactivo al final.

## 2026-12-12 — Cambio de plan: el paso 6 pasa al plan 018

Al revisar Empleados, el usuario pidió separar el personal de quién entra al sistema y tener
roles y permisos administrables. Se escribió el plan
[018](../018_UsuariosRolesPermisos/). Queda así:
- La pantalla de Empleados del paso 6 sigue como está hasta el paso 3 del 018, que le quita la
  contraseña y el rol. Su criterio de aceptación (cajero de prueba, contraseña, desactivar) se
  prueba con Usuarios en el 018; **no hace falta probarlo aquí**.
- El 017 sigue con el paso 7 (nombres en el corte y el Historial) y el 8 (cierre). En el 7, el
  criterio usa datos que ya existan en lugar del cajero de prueba.
- Se entra con el número de empleado, como hoy.

## Estado BD

Ejecutados por el usuario el 2026-12-12: `01`, `02`, `03` y `04`. Comprobado con consultas de
solo lectura: `sesiones_empleado` y `bitacora_catalogos` con RLS, sin privilegios para `anon`
ni `authenticated`, y vacías; las 13 funciones son `security definer` con `search_path` fijo;
`anon` ejecuta todas menos `admin_de_sesion`. Después de las pruebas del usuario: 1 sesión y 5
filas en la bitácora (ver arriba). Sin ejecutar: `99`. `05` no se escribe: lo reemplaza `018/sql/08` (ver el paso 8).

## 2026-12-12 — Paso 7 hecho: nombres en el corte y el Historial

Lo pidió el usuario: el corte #2 lo abrió el 1001 y lo cerró el 2002, y el ticket ponía solo al
segundo (la pantalla solo conocía el nombre de quien tenía la sesión).

- `datos.nombresEmpleados()`: RPC `nombres_empleados` (script 02), devuelve un `Map` id ->
  nombre; si falla, un `Map` vacío y la pantalla sigue, sin nombres.
- Caja: se carga junto con la caja abierta. La tabla de cortes anteriores muestra abajo de
  cada fecha quién abrió y quién cerró; el ticket del corte imprime a los dos.
- Historial: se carga con el primer detalle que se abre. El detalle dice "Tomó la orden",
  cada pago "cobró …" y una cancelación "Pidió" y "Autorizó" con el nombre de cada quien.
- `historialOrdenes` trae `empleado_id`; `pagosDeOrden` trae `cobrado_por`.
- Rutas en `?v=2026-12-12z`.

Verificado en el navegador con lecturas reales (sin escribir): cortes #1 a #3 con quién
abrió y cerró cada uno (el #2: Don Patron Everesth y Esmeralda Santillan); el ticket del #3
imprime los dos nombres; una orden cobrada muestra quién la tomó y quién cobró cada pago; la
cancelada, quién la tomó, pidió y autorizó.

## 2026-12-12 — Paso 8: se cierra junto con el 018

- El script `05` (quitarle `login_empleado` a `anon`) no se escribe: lo reemplaza
  `018/sql/08_ddl_quitar_login_viejo_empleados.sql`, que borra la función.
- Los documentos del cierre (`esquema-bd.md`, `mapa-sistema.md`, `AGENTS.md`) se pusieron al
  día en el paso 8 del 018, con las pantallas, tablas y funciones de los dos planes.
- El plan queda cerrado cuando el usuario corra el `08` del 018.

## 2026-12-12 — Plan cerrado

El usuario corrió `018/sql/08`: `login_empleado` ya no existe (comprobado en `pg_proc`), que era
el criterio del paso 8. El login sigue por `iniciar_sesion`.

