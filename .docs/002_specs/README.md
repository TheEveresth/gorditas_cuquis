# Planes de cambio

Índice de los cambios que no caben en una sesión. Una línea por plan: es lo primero que se lee al
empezar, así que no crece a resumen. El procedimiento está en la skill `plan-cambio`.

| `NNN` | Plan | Estado | De qué se trata |
|---|---|---|---|
| [009](009_DeudasBd/) | Deudas de la base | abierto | `revoke` de `rls_auto_enable()`; script escrito, sin ejecutar |
| [013](013_PrecioGordita/) | Precio de la gordita y catálogo real | **cerrado** 2026-12-12 | catálogo real cargado; la gordita se captura y se cobra con sus guisos en `tomar-orden` y `pos` |
| [015](015_AjustesOperacion/) | Ajustes de operación tras el rediseño | en curso | 12 ajustes: validaciones, paquetes, ticket, estados de mesa, subcategorías, historial |
| [016](016_CajaYCancelacion/) | Caja, pago dividido y cancelación | **cerrado** 2026-12-12 | apertura y corte de caja, pago efectivo + tarjeta, cancelar pedidos con autorización de admin |

Estados: `abierto` (escrito, sin empezar), `en curso`, `cerrado`.

## Numeración única

`NNN` es de tres dígitos, consecutivo, y **no se reusa** ni se repite con los de
`.docs/003_deuda/`. Antes de crear una carpeta:

```bash
ls .docs/002_specs/
git ls-tree --name-only origin/main .docs/002_specs/   # sin fetch
```

Si el número choca, se avisa y se propone el siguiente libre. No se renombra sin confirmación.

## Qué lleva una carpeta

```
<NNN>_<NombreEnPascalCase>/
  01_spec.md      qué quiere el negocio, en palabras del negocio
  02_impacto.md   archivos y tablas que toca; deuda que roza
  03_pasos.md     pasos numerados con criterio de aceptación
  04_avance.md    lo hecho, con fecha, y la sección "Estado BD"
  sql/            scripts en orden; los ejecuta una persona, no el agente
```

## Candidatos (sin plan todavía)

En orden de lo que más haría falta, según `.docs/003_deuda/` y las reglas de negocio:

1. Pantalla de administración de catálogos (productos, categorías, mesas, empleados, guisos):
   es lo que sigue al plan 013, porque cargar el catálogo por script cada vez que cambia un
   precio no se sostiene.
2. Roles y permisos: hay `admin` y `cajero`; el plan 016 usa el rol solo para cancelar. Un
   esquema completo de permisos va con la administración de empleados.
3. Reporteadores (ventas, cortes por periodo, cancelaciones por motivo).
4. Proveedores y gastos; luego nómina (empieza por levantar las reglas con el dueño) e
   inventario. Cada módulo es su propio plan.

Antes de subir a producción (decidido el 2026-12-12): catálogos, reportes, proveedores y
nómina.

Aparte de la lista, **antes del despliegue**: un script quirúrgico de limpieza que borre de
verdad (no borrado lógico) las órdenes, pagos y renglones de prueba y deje el catálogo y lo
que sirva. Decidido el 2026-12-12: mientras sigamos en desarrollo, los datos de prueba se
quedan. Hay que inventariarlos antes de escribirlo (pagos de abril-mayo, los 5 del 2026-11-21,
PRUEBA 013 y los productos de prueba inactivos).

Ya no está en la lista: cargar el catálogo y modelar el precio de la gordita, que fue el plan
[013](013_PrecioGordita/), cerrado el 2026-12-12; y que `pedidos.html` muestre las órdenes de mesa,
hecho el 2026-11-21 (deuda 003).
