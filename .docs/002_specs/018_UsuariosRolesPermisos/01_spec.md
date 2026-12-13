# 018 — Usuarios, roles y permisos

## Para qué

Hoy cada empleado es también un usuario del sistema: la pantalla de Empleados pide contraseña y
rol a todos. No es así en el local: la cocinera o una mesera son parte del personal (nómina,
historial) y no entran al POS. Y lo que puede hacer quien sí entra se reduce a dos roles fijos,
`admin` y `cajero`.

Se separan tres cosas:

1. **Empleados**: el personal del negocio.
2. **Usuarios**: quién de ese personal entra al sistema.
3. **Roles y permisos**: qué pantallas ve y qué acciones especiales puede hacer cada usuario.

## Qué se quiere

### 1. Empleados (el personal)
- Número de empleado, nombre, teléfono (opcional, hasta 10 dígitos), sueldo semanal y activo.
- Sin contraseña ni rol. Dar de alta a alguien en el personal **no** le da acceso.
- El sueldo solo lo ve quien tiene el permiso "Ver sueldos".
- Desactivar a un empleado también le quita el acceso si era usuario.

### 2. Usuarios (quién entra)
- Un usuario es un empleado activo con contraseña, un rol y, si hace falta, permisos extra solo
  para él ("a Lupita también déjala hacer el corte").
- **Se entra con el número de empleado** y la contraseña, como hoy. El número es único; el
  nombre no (hay dos Toñita y dos María).
- Dar de alta, cambiar el rol o los permisos extra, poner una contraseña nueva, desactivar.
- Nadie se desactiva a sí mismo y **siempre queda al menos un usuario activo que puede
  administrar usuarios y roles**: el sistema no deja cerrar la puerta con la llave adentro.

### 3. Roles y permisos
- Los **permisos** los define el sistema (cada uno necesita código que lo respete):
  - **Pantallas**: Panel, Nueva orden, Mesas, Pedidos, Cobro, Historial, Caja, Catálogos,
    Empleados, Usuarios, Roles.
  - **Acciones especiales**: cancelar un pedido, autorizar la cancelación de otro, abrir caja y
    hacer el corte, entradas y retiros de caja, ver sueldos.
- Los **roles** se administran: crear uno ("Mesera", "Encargado"), describirlo, marcar sus
  permisos, desactivarlo si ya no tiene usuarios. `admin` (todo) y `cajero` (la operación de
  hoy) quedan como los dos primeros.
- Los permisos de un usuario son los de su rol más sus extras.

### 4. Cancelar un pedido
- Lo hace quien tiene "Cancelar un pedido".
- Si además tiene "Autorizar cancelación", no se le pide nada más. Si no, otro usuario con ese
  permiso escribe su número y su contraseña, como hoy.

## Quién puede

Usuarios y Roles: quien tenga esos permisos (al principio, `admin`). Empleados: quien tenga
"Empleados". Cada cambio queda en la bitácora de catálogos: quién, cuándo, qué había y qué quedó,
sin contraseñas.

## Dónde se hace cumplir

- El menú y cada pantalla se muestran según los permisos de quien entró.
- La base revisa el permiso con el token de la sesión en: catálogos, empleados, usuarios, roles,
  cancelar y autorizar cancelación.
- **Límite que se acepta en este plan**: tomar órdenes, cobrar y mover la caja escriben directo
  en las tablas o reciben el id del empleado (deuda 014); para esas, el permiso se respeta solo
  en el navegador. Llevarlas a funciones con token es otro plan.
- Un cambio de permisos aplica cuando el usuario vuelve a entrar.

## Lo que no entra

Puestos del personal (cocinera, mesera: tablas `puestos` y `empleado_puestos`), nómina, reglas
por horario, permisos para cada botón de cada pantalla y pasar la operación a funciones con
token.
