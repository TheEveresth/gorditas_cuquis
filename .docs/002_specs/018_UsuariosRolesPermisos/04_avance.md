# 018 — Avance

## 2026-12-12 — Plan escrito

Viene de la revisión del paso 6 del plan 017: el usuario pidió separar el personal de quién
entra al sistema, y un catálogo de roles y permisos.

Decisiones del usuario:
- Se entra con el **número de empleado** (no con un nombre de usuario): hay dos Toñita y dos
  María, y el número es único.
- Plan aparte (018); el 017 cierra con catálogos, el personal y los nombres en el corte.
- Permisos = los del rol + extras por usuario.
- Los puestos del personal no entran.

Escritos `01_spec.md`, `02_impacto.md`, `03_pasos.md` y los scripts `01`–`07` y `99`.

## 2026-12-12 — Scripts 01 a 07 corridos y verificados

El usuario corrió `01`–`07`. Comprobado con consultas de solo lectura:
- `permisos`, `rol_permisos`, `usuarios` y `usuario_permisos` con RLS; `anon` solo tiene
  `SELECT` en `permisos`.
- 16 permisos; `admin` con 16 y `cajero` con 10.
- Un usuario: el 1001, rol `admin`, activo, con los 16 permisos efectivos.
- `empleados.password_hash` ya acepta nulos.
- `iniciar_sesion` devuelve `permisos`. Las funciones nuevas son `security definer` con
  `search_path` fijo; `anon` no ejecuta `permisos_de_empleado`, `sesion_con_permiso`,
  `revisar_quien_administra` ni `admin_de_sesion`.
- Conviven las dos versiones de `admin_guardar_empleado` (7 y 9 argumentos) hasta el `08`.

## 2026-12-12 — Paso 2 hecho: la sesión trae permisos

- `sesion.js`: la sesión guardada exige `permisos` (una de antes vuelve al login);
  `tienePermiso(clave)`, la lista `PANTALLAS` (pantalla → permiso) y `primeraPantalla()`.
  `esAdmin()` ya no existe.
- **Cambio frente al plan**: sin permiso, la pantalla no muestra un aviso en su lugar sino que
  manda a la primera permitida y ahí sale el aviso "Tu usuario no tiene acceso a …". Un script
  clásico no puede detener a los que siguen, así que esto es lo más limpio sin tocar cada
  pantalla. Sin ninguna pantalla permitida, se cierra la sesión y el login lo explica.
- `shell.js`: el menú filtra por permiso (ya no `soloAdmin`), muestra el aviso y el logo lleva
  a la primera pantalla permitida.
- `index.js`: sigue mandando al Panel después de entrar; si no lo tiene, `sesion.js` lo lleva a
  la primera permitida. Muestra el aviso de "sin pantallas".
- `catalogos.js` y `empleados.js` revisan `tienePermiso` en lugar del rol.
- Skill `pantalla-cuquis`: `tienePermiso`, `PANTALLAS` y la sesión con `permisos`.
- Rutas en `?v=2026-12-12v`.

Verificado en el navegador con sesiones simuladas en `localStorage`:
- sesión sin `permisos` → al login y se borra;
- admin (16): todo el menú, con Administración;
- cajero (10): sin el grupo Administración;
- "mesera" (Nueva orden, Mesas, Pedidos): abrir `historial.html` lleva a Nueva orden con el
  aviso "Tu usuario no tiene acceso a Historial."; `catalogos.html` igual; el logo apunta a
  Nueva orden;
- rol sin pantallas: se llama `cerrar_sesion` (simulada) y el login muestra el aviso.

No verificado: el login real con permisos (lo prueba el usuario: entrar de nuevo).

## 2026-12-12 — Paso 3 hecho: Empleados = el personal

- `empleados.html`: sin rol, sin contraseña inicial y sin el diálogo "Contraseña"; el sueldo va
  en `#empCampoSueldo`, oculto sin `ver_sueldos`. Subtítulo "El personal del negocio"; el
  diálogo dice que el acceso se da en Usuarios.
- `empleados.js` reescrito: columnas Número, Nombre, Teléfono, Sueldo (solo con
  `ver_sueldos`), "Entra al sistema" (Sí / Desactivado / No) y Estado. Sin `ver_sueldos` no
  manda sueldo y la base conserva el que tenía.
- Desactivar avisa, si la persona es usuario activo, que también pierde el acceso.
- `datos.adminGuardarEmpleado` llama a la versión de 7 argumentos (sin `p_rol` ni
  `p_password`).
- Rutas en `?v=2026-12-12w`.

Verificado en el navegador con las RPC simuladas:
- con todos los permisos: las 7 columnas; "Sí", "No" y "Desactivado" según el usuario; alta sin
  sueldo no llama a la base; alta manda nombre limpio, teléfono nulo y sueldo; desactivar a una
  usuaria activa avisa del acceso y a quien no es usuario no; ya no existen los campos de rol,
  contraseña ni el botón "Contraseña";
- con solo Panel y Empleados: sin la columna ni el campo de sueldo, y al guardar manda
  `p_sueldo_semanal` nulo; el menú muestra solo Panel y Empleados.

No verificado: el guardado real (criterio del paso: alta de una persona del personal que no
puede entrar al sistema; se prueba junto con Usuarios en el paso 4).

## 2026-12-12 — Paso 4 hecho: Usuarios

- `usuarios.html` + `js/pantallas/usuarios.js`; enlace "Usuarios" (icono nuevo `llave`; también
  se agregó `escudo` para Roles) en Administración. Mismo acomodo que Catálogos.
- Tabla: número, nombre ("Tú"), rol, permisos extra y estado; el estado dice "Empleado
  inactivo" o "Rol inactivo" cuando el usuario está activo pero no puede entrar por eso.
- Alta: se elige del personal activo sin usuario, como "2002 · María Ruiz" (el número
  distingue a las que se llaman igual); rol (solo activos, más el actual al editar);
  contraseña y su confirmación; permisos extra en casillas agrupadas (pantallas, acciones) que
  solo muestran lo que el rol no trae, y la ayuda dice lo que el rol sí trae.
- Editar: el empleado no cambia; rol y extras. Los extras elegidos se guardan aparte de las
  casillas, así que cambiar a un rol que ya los trae y regresar no los pierde.
- Contraseña nueva aparte; activar o desactivar (manda `p_permisos_extra` nulo para no tocar
  los extras). Si alguien cambia sus propios permisos se le avisa que aplican al volver a entrar.
- `datos.permisos()` (lectura de `permisos`), `adminListarUsuarios`, `adminEmpleadosSinUsuario`,
  `adminListarRoles`, `adminGuardarUsuario`, `adminGuardarRol` y la función común `rpcLista`.
- Estilos "USUARIOS Y ROLES" en `03-pantallas.css`: `.permisos-dialogo` (600 px),
  `.permisos-lista`, `.permiso-opcion`, `.usuarios-quien`.
- Rutas en `?v=2026-12-12x`.

Verificado en el navegador con el catálogo real de permisos y las RPC simuladas:
- lista con "Empleado inactivo"; alta con dos "María Ruiz" distinguidas por número; sin
  empleado no llama a la base; extras de cajero = Catálogos, Empleados, Usuarios, Roles,
  Autorizar cancelación y Ver sueldos; manda empleado, rol, contraseña y extras;
- editar: sin contraseña ni selector de empleado; cambiar a admin dice "El rol ya trae todos
  los permisos" y regresar a cajero conserva "Ver sueldos" (falló la primera vez y se
  corrigió); con admin manda extras vacíos;
- desactivarse a sí mismo y el candado "Debe quedar al menos un usuario…" muestran el error de
  la base (en aviso y en el diálogo); contraseña nueva manda la contraseña y extras nulos.

No verificado: el guardado real (criterio del paso; lo prueba el usuario).

## 2026-12-12 — Arreglo de paso: la caja no se releía después de imprimir el corte

Lo reportó el usuario al hacer un corte con un cajero de prueba: el corte se guardó (corte #2,
abrió 1001, cerró 2002, comprobado en la base) pero la pantalla quedó en "No se pudo leer la
caja" con el aviso "Error al consultar la caja".

- No era el rol ni los permisos: en los registros de la API, después de `cerrar_caja` no llegó
  ninguna consulta, ni en este corte ni en el #1 (19:53, admin). Viene del plan 016.
- Reproducido en el navegador con el corte simulado: con "Continuar sin imprimir" la caja se
  relee bien; con "Imprimir corte" falla con "Failed to execute 'forEach' on 'Headers': The
  provided callback is no longer runnable". La impresión (`comandas.enviar`) se resolvía dentro
  del `afterprint` del iframe; lo que seguía quedaba ligado a ese iframe y, al quitarlo, el
  navegador rechazaba la consulta.
- Arreglo en `js/core/comanda.js`: `terminar` resuelve en una tarea propia de la ventana
  (`setTimeout`) y quita el iframe después. Cubre toda impresión: comanda, agregado, ticket y
  corte.
- Rutas en `?v=2026-12-12y`.

Verificado: con "Imprimir corte" la caja se relee y queda cerrada, sin errores; el iframe se
quita.

## 2026-12-12 — Paso 5 hecho: Roles

- `roles.html` + `js/pantallas/roles.js`; enlace "Roles" (icono `escudo`) en Administración,
  después de Usuarios. Mismo acomodo que Usuarios; no hizo falta CSS nuevo.
- Tabla: rol ("Tu rol" en el de la sesión), descripción, permisos ("Todos" o "7 pantallas ·
  3 acciones", con los nombres al pasar el mouse), usuarios activos y estado.
- Alta y edición: nombre, descripción y las 16 casillas agrupadas (pantallas, acciones
  especiales), con "N de 16 marcados" y, si el rol tiene usuarios activos, el aviso de que el
  cambio les aplica al volver a entrar. Valida nombre y al menos un permiso antes de llamar.
- Desactivar un rol con usuarios activos se avisa antes de llamar a la base; sin usuarios,
  pide confirmación. El error de la base (candado de quien administra, nombre repetido) se
  muestra en el diálogo.
- Rutas en `?v=2026-12-12r`.

Verificado en el navegador con el catálogo real de permisos y las RPC simuladas: lista con
"Todos" y "7 pantallas · 3 acciones"; desactivar cajero con 3 usuarios avisa y no llama a la
base; alta vacía pide nombre, luego permisos; "Mesera de piso" con Nueva orden, Mesas y Pedidos
manda nombre limpio, descripción y esos 3 permisos; editar admin quitando Roles manda 15 y
muestra el candado de la base sin cerrar el diálogo; activar un rol inactivo manda sus datos
con `activo` verdadero.

No verificado: el guardado real y que un usuario con "Mesera" solo vea esas pantallas
(criterio del paso; lo prueba el usuario).

## 2026-12-12 — Ajuste del paso 5: el error del candado no se veía

Lo reportó el usuario al probar: quitarle "Roles" a admin no se guardó (correcto), pero nada lo
decía. El error se pintaba al final del cuerpo del diálogo, que se desplaza, debajo de las 16
casillas; el diálogo seguía abierto y parecía que el botón no hacía nada.

- En `roles.html` y `usuarios.html` el error del diálogo largo sale del cuerpo y queda fijo
  entre el cuerpo y el pie (clase nueva `.dialogo-error` en `03-pantallas.css`, fondo de
  peligro suave).
- Roles traduce el candado: "No se guardó: nadie activo quedaría con los permisos Usuarios y
  Roles a la vez… Dáselos primero a otro usuario activo (por rol o como permisos extra)."
- Rutas en `?v=2026-12-12s`.

Verificado en el navegador (RPC simulada que responde el candado): el aviso aparece visible
dentro del diálogo, sin desplazar, y el diálogo sigue abierto con los cambios.

Respondido al usuario (leído de la base, sin cambios): el candado cuenta solo usuarios que
pueden entrar —usuario, empleado y rol activos, `permisos_de_empleado`— con `usuarios` y
`roles` juntos, por rol o por extras. Un admin desactivado no cuenta, así que el bloqueo es el
mismo; y la pantalla nunca queda inaccesible por esa vía. Lo revisan también guardar usuario y
guardar empleado (desactivar al empleado del único que administra).

## 2026-12-12 — Paso 6 hecho: cancelación con permisos

- `datos.cancelarPedido(token, …)` llama a `cancelar_pedido` (script 07) y devuelve
  `{ error, sesionVencida }` al fallar. Se quitó `datos.cancelarOrden`: ya nadie llama a
  `cancelar_orden` desde la app (la función de la base se borra en el script 08).
- `cancelacion.js`: `sePuede` exige el permiso "Cancelar un pedido", así que el botón
  desaparece en Pedidos, Cuentas e Historial sin tocar esas pantallas. Con "Autorizar
  cancelación" se ocultan número y contraseña y se mandan nulos; sin él se piden los de quien
  autoriza (el número ya no viene prellenado con el propio). Si la sesión venció, avisa y
  manda al login. Textos: "de quien autoriza" en lugar de "del administrador".
- Rutas en `?v=2026-12-12t`.

Verificado en el navegador (Pedidos con las órdenes abiertas reales y la RPC simulada):
- cajero: el diálogo pide número y contraseña, valida los dos, manda token, motivo, número y
  contraseña; el error de autorización de la base se muestra, borra la contraseña y pone el
  foco en ella; al aceptar, el diálogo devuelve cancelado;
- con "Autorizar cancelación": sin campos de autorización, manda número y contraseña nulos;
- botón de cancelar: 2 en Pedidos con el permiso, 0 sin él.

No verificado: la cancelación real y que en la orden queden quién canceló y quién autorizó
(criterio del paso; lo prueba el usuario).

## 2026-12-12 — Paso 7 hecho: Caja según permisos

- `caja.html`: los botones llevan `data-permiso` (Entrada y Retiro `caja_movimientos`,
  Hacer corte `caja_corte`) y hay un aviso para la caja cerrada sin permiso de abrir.
- `caja.js`: oculta cada botón sin su permiso y el grupo si no queda ninguno; sin
  `caja_corte` no aparece el formulario de apertura, sale "alguien que pueda abrir la caja
  tiene que abrirla con el fondo inicial" y el subtítulo dice "Caja cerrada: todavía no se
  puede cobrar". Se corrigió el comentario de cabecera (los nombres ya salen de la base).
- Solo de pantalla, como dice la spec: `abrir_caja`, `registrar_movimiento_caja` y
  `cerrar_caja` todavía no reciben el token.
- Rutas en `?v=2026-12-12u`.

Verificado en el navegador con la caja real (cerrada) y sesiones falsas, solo lectura:
- solo "Caja": aviso en lugar del formulario, sin botones;
- con "Entradas y retiros": Entrada y Retiro, sin corte ni formulario;
- con "Abrir caja y hacer el corte": formulario de apertura y Hacer corte, sin Entrada ni
  Retiro.

## 2026-12-12 — Paso 8: cierre (falta que el usuario corra 08)

- `sql/08_ddl_quitar_login_viejo_empleados.sql` escrito. Antes, solo lectura: ninguna vista ni
  política usa `empleados.password_hash` ni `rol_sistema_id`; de las funciones, solo las que
  borra (`login_empleado`, `cancelar_orden`, `admin_guardar_empleado` de 9 argumentos); la de 7
  solo las quita del JSON de la bitácora, y `iniciar_sesion` y `cancelar_pedido` leen
  `usuarios.password_hash`. Nada en `js/` ni en los `.html` llama a lo que se borra. Datos al
  revisar: 3 empleados (1 con hash y 1 con rol en `empleados`), 3 usuarios activos.
- El 08 se detiene sin tocar nada si hay una contraseña en `empleados` sin usuario o si no
  queda nadie activo con Usuarios y Roles. Es irreversible: pide respaldo previo.
- Reemplaza el script 05 que tenía pendiente el plan 017 (quitarle `login_empleado` a `anon`):
  la función se borra.
- `esquema-bd.md` puesto al día con 016, 017 y 018 (columnas leídas de `information_schema` y
  funciones de `pg_proc`): caja, cancelación, `pagos_venta.corte_id`, sesiones, bitácora,
  usuarios, roles, permisos y la tabla de funciones con quién las ejecuta.
- `mapa-sistema.md` (login por `iniciar_sesion`, qué falta), `AGENTS.md` (credenciales), skill
  `supabase-cuquis` (ejemplo de RPC con `nombres_empleados` y el token), deuda 014 (referencias).
- Deuda nueva **019**: tomar órdenes, cobrar y la caja no revisan permisos en la base (el
  límite aceptado en la spec). Se anotó aparte de la 014 porque es otro problema (autoría y
  permisos, no privilegios de Postgres); las dos se enlazan.
- Propuestas para `MEMORY.md` y `decisiones.md`: en el chat; el agente no las agrega.

Para cerrar el plan falta: respaldo, correr `08` y su consulta de verificación, y comprobar que
entrar, cancelar y administrar siguen funcionando.

## 2026-12-12 — Plan cerrado: 08 corrido y verificado

El usuario corrió `08`. Comprobado con consultas de solo lectura:
- la verificación del script devuelve cero filas: `empleados` ya no tiene `password_hash` ni
  `rol_sistema_id` (ni su llave foránea) y no existen `login_empleado`, `cancelar_orden` ni
  `admin_guardar_empleado` de 9 argumentos;
- `empleados` queda con id, número, nombre, teléfono, sueldo, activo y fecha;
- siguen ejecutables por `anon`: `iniciar_sesion`, `cerrar_sesion`, `nombres_empleados`,
  `cancelar_pedido`, `admin_listar_empleados`, `admin_guardar_empleado` (7), `admin_guardar_usuario`
  y `admin_guardar_rol`;
- 3 empleados, 3 usuarios activos, 1 que administra usuarios y roles.

El script se renombró de `08_ddl_quitar_credenciales_empleados.sql` a
`08_ddl_quitar_login_viejo_empleados.sql` al hacer el commit: la regla `*credencial*` del
`.gitignore` (secretos) lo dejaba fuera aunque no trae ninguno. El contenido es el mismo que se
corrió.

Queda: la deuda 019 (operaciones del día sin token). Las propuestas para `MEMORY.md` y
`decisiones.md` se hicieron en el chat.

## Estado BD

Ejecutados por el usuario el 2026-12-12: `01`–`07` (verificados, ver arriba). Sin ejecutar:
`99`. `08` corrido por el usuario el 2026-12-12 y verificado.
