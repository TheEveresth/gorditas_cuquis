# 018 — Pasos

Requiere: el plan 017 con sus scripts 01–04 corridos (sesiones con token y bitácora).

## Paso 1 — Base: usuarios, roles, permisos y funciones (corrido y verificado 2026-12-12)

Archivos: `sql/01` a `sql/07`.

Criterio de aceptación: con 01–07 corridos, la consulta de verificación de cada script da lo
esperado: 16 permisos; `admin` con los 16 y `cajero` con 10; un usuario (el dueño) con rol
`admin`; `iniciar_sesion` devuelve `permisos`; las funciones nuevas son `security definer` con
`search_path` fijo y `anon` ejecuta las públicas pero no `permisos_de_empleado` ni
`sesion_con_permiso`. El login de la app actual sigue funcionando.
Pendiente de ejecutar: `sql/01` a `sql/07` (los corre el usuario).

## Paso 2 — La sesión trae permisos (hecho 2026-12-12)

Archivos: `js/core/datos.js`, `js/core/sesion.js`, `js/core/shell.js`,
`js/pantallas/index.js`, `catalogos.js`, `empleados.js`.

- Al entrar se guardan los permisos con la sesión; `tienePermiso(clave)` en `sesion.js`.
- El menú pinta solo las pantallas permitidas; cada pantalla revisa su permiso al cargar y, si
  no lo tiene, dice que no tiene acceso (sin consultar nada).
- Después del login se va a la primera pantalla permitida (hoy siempre el Panel).
- Una sesión guardada sin permisos (de antes de este paso) vuelve al login.

Criterio de aceptación: como admin se ve todo; como cajero, lo de hoy; un usuario con un rol sin
"Historial" no lo ve en el menú y si abre `historial.html` a mano ve el aviso.

## Paso 3 — Empleados = el personal (hecho 2026-12-12)

Archivos: `empleados.html`, `js/pantallas/empleados.js`, `js/core/datos.js`.

- Sin contraseña ni rol. Columna "Usuario" (sí / no) para saber quién entra al sistema.
- El sueldo sale solo con "Ver sueldos"; sin él, la columna no aparece y al guardar se conserva
  el sueldo que tenía.
- Desactivar avisa si la persona es usuario: también pierde el acceso.

Criterio de aceptación: dar de alta a una persona del personal sin contraseña; no puede entrar
al sistema; desactivar a un empleado que es usuario le quita el acceso.

## Paso 4 — Usuarios (hecho 2026-12-12)

Archivos: `usuarios.html`, `js/pantallas/usuarios.js`, `js/core/datos.js`, `js/core/shell.js`,
`css/03-pantallas.css`.

- Tabla: número, nombre, rol, permisos extra, estado.
- Alta: se elige un empleado activo que todavía no es usuario (por número y nombre, para
  distinguir a las dos María), rol, contraseña y su confirmación.
- Editar rol y permisos extra (casillas de los permisos que el rol no trae); contraseña nueva
  aparte; activar o desactivar.

Criterio de aceptación: el usuario da de alta un usuario de prueba con rol cajero y entra con
su número; le agrega "Ver sueldos" como extra y al volver a entrar lo tiene; quitarse a sí mismo
o dejar el sistema sin quien administre usuarios y roles da el error de la base.

## Paso 5 — Roles (hecho 2026-12-12)

Archivos: `roles.html`, `js/pantallas/roles.js`, `js/core/datos.js`, `js/core/shell.js`,
`css/03-pantallas.css`.

- Tabla: rol, descripción, cuántos usuarios lo tienen, estado.
- Alta y edición con nombre, descripción y casillas de permisos agrupadas (pantallas,
  acciones); desactivar solo sin usuarios activos.

Criterio de aceptación: crear "Mesera" con Nueva orden, Mesas y Pedidos, asignárselo al usuario
de prueba y comprobar que al entrar solo ve esas pantallas; quitarle a `admin` el permiso
"Roles" cuando es el único que lo tiene da el error de la base.

## Paso 6 — Cancelación con permisos (hecho 2026-12-12)

Archivos: `js/core/cancelacion.js`, `js/core/datos.js`.

- El botón Cancelar se ve solo con "Cancelar un pedido".
- Con "Autorizar cancelación", el diálogo ya no pide número ni contraseña. Sin él, pide los de
  otro usuario que lo tenga.
- Llama a `cancelar_pedido` con el token.

Criterio de aceptación: como cajero, cancelar pide la autorización y la acepta solo de un
usuario con el permiso; como admin, se cancela sin escribir contraseña; en la orden quedan
quién canceló y quién autorizó.

## Paso 7 — Caja según permisos (hecho 2026-12-12)

Archivos: `js/pantallas/caja.js` (y su `.html` si hace falta).

- Abrir caja y hacer el corte, solo con "Abrir caja y hacer el corte"; Entrada y Retiro, solo
  con "Entradas y retiros". Sin ellos se ve el estado de la caja pero no los botones.

Criterio de aceptación: un rol sin esos permisos ve la caja sin los botones. (Solo navegador:
ver el límite en la spec.)

## Paso 8 — Cierre (hecho 2026-12-12)

Archivos: `sql/08_ddl_quitar_login_viejo_empleados.sql` (se escribe aquí), `esquema-bd.md`,
`mapa-sistema.md`, `decisiones.md` (propuesta), `AGENTS.md`, `MEMORY.md` (propuesta),
`.docs/003_deuda/` (el límite de la deuda 014).

Criterio de aceptación: con respaldo previo y `08` corrido, `empleados` ya no tiene
`password_hash` ni `rol_sistema_id`, `login_empleado`, `cancelar_orden` y la versión vieja de
`admin_guardar_empleado` ya no existen, y entrar, cancelar y administrar siguen funcionando.
