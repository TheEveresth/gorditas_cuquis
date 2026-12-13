# 017 — Catálogos de administración

Pedido del usuario el 2026-12-12, al cerrar el plan 015. Es el primero de los módulos que van
antes de subir a producción (catálogos, reportes, proveedores y nómina). Hoy cambiar un precio,
dar de alta un guiso o un empleado exige que alguien escriba y corra un script.

## Qué se quiere

Que un **administrador** mantenga desde el POS lo que usa la operación diaria, sin scripts:

### 1. Productos
- Dar de alta un producto: nombre, categoría, precio de venta y precio para empleado.
- Cambiar cualquiera de esos datos.
- Desactivarlo (deja de salir en el catálogo de captura y de cobro) y volver a activarlo.
- Buscar por nombre y filtrar por categoría; ver también los inactivos.
- **No se borra** un producto: las órdenes pasadas lo citan. Se desactiva.
- Un cambio de precio aplica a lo que se capture después. Lo ya capturado en una cuenta abierta
  conserva el precio con que se capturó (así funciona hoy: el renglón copia el precio).
- No puede haber dos productos **activos** con el mismo nombre.

### 2. Categorías
- Alta, renombrar, activar y desactivar.
- Una categoría puede colgar de otra principal (como Jugos de Bebidas). Un solo nivel.
- No se desactiva una categoría que todavía tiene productos o subcategorías activas: primero se
  mueven o se desactivan.

### 3. Guisos, tortillas y extras de la gordita
- Alta de un guiso, una tortilla o un extra, con su precio adicional (puede ser $0).
- Cambiar nombre y precio; activar y desactivar.
- No se puede dejar sin ninguna opción activa un grupo obligatorio (tortilla y guiso).
- Cambiar el **precio de la combinada** (hoy $2 encima del precio base, con dos o tres guisos).
- Las reglas de cuántos guisos lleva una gordita (1 a 3) y cuántas tortillas (1) **no** se
  editan aquí.

### 4. Parejas sin comisión
- Ver las parejas de guisos que, pedidas juntas y solas, no cobran combinada.
- Agregar una pareja (dos guisos distintos, con un motivo) y quitarla.

### 5. Mesas
- Alta con número y nombre; renombrar; activar y desactivar.
- No se desactiva una mesa con una cuenta abierta.

### 6. Empleados
- Alta: número de empleado (con el que entra), nombre, teléfono (opcional, hasta 10 dígitos),
  rol (`admin` o `cajero`), sueldo semanal y contraseña inicial.
- Cambiar sus datos y su rol; ponerle una contraseña nueva cuando la olvide; desactivarlo.
- Un empleado desactivado no puede entrar y su sesión abierta deja de servir para administrar.
- Un administrador no puede desactivarse a sí mismo ni quitarse el rol, y siempre debe quedar al
  menos un administrador activo.
- La contraseña nunca se muestra ni se guarda legible; el sueldo solo lo ve un administrador.

### 7. Nombres de empleados donde hoy sale un número
Con el catálogo de empleados, el corte de caja y el Historial muestran el nombre de quien abrió,
cerró, cobró, pidió o autorizó (hoy solo sale si es quien tiene la sesión).

## Quién puede

Solo un **administrador**. El cajero no ve la opción en el menú y, aunque llegue a la pantalla,
la base rechaza cualquier cambio. Cada cambio queda registrado: quién, cuándo, qué había antes y
qué quedó.

## Lo que no entra

Puestos y datos de nómina más allá del sueldo semanal (van con nómina); permisos finos por
pantalla para el cajero (roles y permisos, siguiente plan); recetas e insumos (inventario);
clientes; importar o exportar el catálogo desde Excel; borrar físicamente cualquier registro.
