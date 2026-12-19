# Mapa del sistema

POS web de Gorditas Cuquis. Sitio estático (HTML + CSS + JS plano, sin build) servido como
archivos, que habla directo con **Supabase** desde el navegador con la llave `publishable`
(rol `anon`). No hay servidor propio ni API intermedia: lo que el navegador no pueda hacer con
esa llave, se resuelve con una función de la base (RPC).

```
Navegador                         Supabase (fkzargiqommrbagqnemm)
┌──────────────────────┐          ┌────────────────────────────────┐
│ <pagina>.html        │          │ PostgREST  ── RLS + GRANT      │
│ css/01..03           │  HTTPS   │   tablas: ordenes, items, ...  │
│ js/core/datos.js ────┼─────────▶│                                │
│ js/core/sesion.js    │   anon   │ RPC (security definer)         │
│ js/pantallas/*.js    │          │   iniciar_sesion, cobrar_...   │
└──────────────────────┘          └────────────────────────────────┘
```

## Flujo del negocio

```
                     ┌─ mesas → cuentas ──┐
login → dashboard ───┤                    ├─→ tomar-orden → (orden abierta)
                     └─ nueva orden ──────┘
                                                     │
                              pedidos (cocina) ◀─────┘
                                                     │
                                       pos (cobro) ◀──┴── cuentas / pedidos
                                                     │
                                            orden cerrada
```

1. **Entrar.** `index.html` pide número de empleado y contraseña. La contraseña del **usuario**
   (`usuarios`, plan 018) se verifica con `bcrypt` **dentro de la base** (RPC
   `iniciar_sesion`), que devuelve un token de 12 horas y los permisos (rol + extras). Lo que
   vuelve queda en `localStorage`; `sesion.js` manda a cada quien solo a las pantallas que su
   rol permite y el menú solo muestra esas.
2. **Abrir cuenta.** De mesa (`mesas` → `cuentas`) o para llevar (`tomar-orden`,
   tipo "Para llevar"; la pantalla `para-llevar` se quitó el 2026-12-12, plan 015). Se crea un
   renglón en `ordenes` con `estado = 'abierta'` y `tipo = 'local' | 'para_llevar'`.
3. **Capturar.** `tomar-orden` agrega los productos. Los renglones se agrupan en **paquetes**
   (`orden_paquetes`): un paquete es lo que va junto para una persona o para una entrega.
4. **Cocina.** `pedidos` muestra la cola: **una sola lista** con las órdenes abiertas de mesa y
   para llevar, en orden de llegada y etiquetadas "Mesa 3" o "Para llevar". `pendiente` y
   `en_produccion` van juntas en "Por preparar"; `listo` aparte.
5. **Cobrar.** `pos` permite cobrar **renglones sueltos**, no toda la cuenta: cada `orden_items`
   tiene su bandera `pagado`. Al cobrar se llama la RPC `cobrar_items`, que en **una
   transacción** registra el pago, marca los renglones y, si ya no queda nada pendiente, cierra
   la orden (`estado = 'cerrada'`, `closed_at`).

## Las pantallas

| Pantalla | Script | Qué hace | Tablas que toca |
|---|---|---|---|
| `index.html` | `js/pantallas/index.js` | login | RPC `iniciar_sesion` (y `cerrar_sesion` al salir) |
| `dashboard.html` | `dashboard.js` | ventas del día, órdenes, mesas con cuenta abierta | `pagos_venta`, `ordenes` |
| `mesas.html` | `mesas.js` | mapa de mesas con su total actual | `mesas`, `ordenes` |
| `cuentas.html` | `cuentas.js` | cuentas abiertas de una mesa | `ordenes`, `orden_items` |
| `tomar-orden.html` | `tomar-orden.js` | captura por paquetes; la gordita con su panel (`js/core/gordita.js`) | `productos`, `categorias`, `modificador_*`, `modificadores`, `ordenes`, `orden_paquetes`, `orden_items`, `orden_item_modificadores` |
| `pedidos.html` | `pedidos.js` | seguimiento de pedidos desde el POS (la cocina usa la comanda impresa), con lo que lleva cada gordita | `ordenes`, `orden_items`, `orden_item_modificadores` |
| `pos.html` | `pos.js` | cobro parcial o total; agrega gorditas a la cuenta con el mismo panel; ticket de venta al cerrar | todo lo anterior + RPC `cobrar_items` |
| `tomar-orden.html?editar=<id>` | `tomar-orden.js` | editar una orden abierta: agregar productos (comanda solo de lo agregado); no resta lo cobrado ni lo ya servido | `ordenes`, `orden_paquetes`, `orden_items`, `orden_item_modificadores` |
| `caja.html` | `caja.js` | abrir la caja con su fondo, entradas y retiros de efectivo, corte a ciegas e impresión; cortes anteriores (plan 016) | `cortes_caja`, `movimientos_caja`, `pagos_venta` (lectura); escribe solo por RPC: `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja` |
| `catalogos.html` | `catalogos.js` | solo admin, por pestañas: productos, categorías (un nivel), gordita (guisos, tortillas, extras, combinada y parejas sin comisión) y mesas; alta, cambio, activar o desactivar | `productos`, `categorias`, `modificador_grupos`, `modificadores`, `modificador_excepciones`, `mesas` (lectura); escribe solo por RPC `admin_*` con el token de la sesión |
| `empleados.html` | `empleados.js` | permiso `empleados`: el personal (número, nombre, teléfono, sueldo solo con `ver_sueldos`); alta, cambio, activar o desactivar; dice quién entra al sistema | lee y escribe solo por RPC (`admin_listar_empleados`, `admin_guardar_empleado`) con el token de la sesión; `empleados` no se lee directo |
| `usuarios.html` | `usuarios.js` | permiso `usuarios`: quién del personal entra al sistema, rol, permisos extra, contraseña, activar o desactivar | `permisos` (lectura); lo demás por RPC (`admin_listar_usuarios`, `admin_empleados_sin_usuario`, `admin_listar_roles`, `admin_guardar_usuario`) con el token |
| `roles.html` | `roles.js` | permiso `roles`: roles con sus permisos (pantallas y acciones), alta, cambio, activar o desactivar | `permisos` (lectura); `admin_listar_roles` y `admin_guardar_rol` con el token |
| `historial.html` | `historial.js` | todas las órdenes con filtros combinables (número, nombre, teléfono, fechas de alta, estado); detalle, comanda, ticket o abrir la cuenta | `ordenes`, `orden_items`, `pagos_venta` (solo lectura) |

El archivo más grande es `js/pantallas/pos.js` (~800 líneas). Para ubicarse:
`grep -n "function " js/pantallas/pos.js`.

## Decisiones de arquitectura vigentes

Cómo está armado el código hoy. El registro fechado de todas las decisiones, con su porqué, está
en `decisiones.md`.

- **Interfaz compartida en `js/core/`.** `ui.js` (iconos, diálogos, toasts, formato),
  `shell.js` (navegación), `catalogo.js` (catálogo del POS), `orden.js` (cómo se lee una orden),
  `comanda.js` (comanda impresa) y `ticket.js` (ticket de venta). Guía visual: `design-system.md`. Desde el 2026-12-12.

- **Sin build ni npm.** Se abre el HTML y corre; se edita y se recarga. El costo es que no hay
  módulos: todo son scripts clásicos y variables globales compartidas por orden de carga.
- **El navegador no es de fiar.** La llave viaja al cliente, así que la base defiende sus datos
  con RLS + `GRANT`, y lo sensible o lo que debe ser atómico vive en una RPC
  `security definer`. Los montos a guardar los calcula la base.
- **Una sola base para desarrollo y producción.** No hay ambiente de pruebas: cualquier dato de
  prueba queda en producción.
- **El estado entre pantallas viaja en `localStorage`** (`empleado`, `mesa`, `ordenActual`), no
  en la URL.

## Qué falta

Sin pantalla todavía: gastos, nómina e inventario. Las tablas de esos módulos ya existen,
vacías y sin políticas. (Catálogos y empleados ya tienen pantalla: plan 017; usuarios, roles y
permisos: plan 018.) Desde el plan 021 (2026-12-18) todo lo que escribe recibe el token y la
base revisa el permiso: `anon` ya no escribe directo en ninguna tabla.
Ver `.docs/003_deuda/README.md`.

## De dónde viene

Antes del POS web el negocio operaba con un Excel con macros
(`InterfazDICIEMBRE.xlsm` y el rediseño `SistemaCuquis_Fase1.xlsm`, en
`OneDrive\Escritorio\Documentos\GORDITAS CUQUIS`). De ahí salieron el catálogo real y las reglas
de precio de la gordita, cargados el 2026-12-11/12 (plan 013): ver `reglas-negocio.md`.
