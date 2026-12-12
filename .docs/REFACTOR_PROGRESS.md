# Refactorización Cuquis ERP — avance

Especificación: [`CUQUIS_ERP_REFACTOR_v1.1.md`](CUQUIS_ERP_REFACTOR_v1.1.md). Guía visual:
[`001_arquitectura/design-system.md`](001_arquitectura/design-system.md).
Rama `esantillan`. **Sin commits todavía**: los cambios están en el árbol de trabajo.

## Estado por fase (2026-12-12)

| Fase | Estado | Qué quedó |
|---|---|---|
| 0 Auditoría | hecha | diagnóstico abajo; línea base tomada en el navegador antes de tocar nada |
| 1 Design System | hecha | tokens en `01-base.css`, componentes en `02-componentes.css`, `js/core/ui.js` |
| 2 Layout | hecha | `shell.js` (barra lateral plegable / cajón y barra superior), login dividido, panel con KPIs reales |
| 3 POS | hecha | catálogo compartido, configurador de dos columnas, adición rápida, edición, cantidad, anti doble clic |
| 4 Operaciones | hecha, con pendientes | mesas, cuentas, seguimiento y comanda impresa por el navegador. **Falta la prueba en la impresora física** |
| 5 Validación | hecha | resoluciones, sintaxis, flujos con escritura bloqueada; documentación |

## Diagnóstico de la auditoría (Fase 0)

- Stack: HTML + CSS + JS plano, sin build, sin npm, sin pruebas automatizadas ni lint. Supabase
  desde el navegador. La verificación posible es `node --check` y el navegador.
- Reutilizable tal cual: `datos.js` (capa de datos), el cálculo de precio de `gordita.js`, la RPC
  `cobrar_items`.
- Duplicado: catálogo (categorías + rejilla) y producto rápido entre `tomar-orden.js` y `pos.js`;
  la barra superior copiada en 7 `.html`; estilos de tarjeta repetidos (`welcome-card`,
  `metric-card` usadas para todo).
- Riesgos encontrados (anteriores a este trabajo):
  - **Doble clic duplicaba órdenes y cobros**: "Guardar orden", "Cobrar", "Crear pedido para
    llevar" no se bloqueaban. Corregido con `ui.ocupado()`.
  - **Texto del cliente sin escapar** en `innerHTML` (nombre, notas). Corregido con `ui.esc()`.
  - Si fallaba un renglón al guardar, la orden quedaba creada y el carrito seguía lleno: volver a
    guardar creaba otra orden. Ahora se avisa y se manda a Pedidos.
  - `pos.html` **escribe al cargar** (`actualizarTotalesOrden`, y crea un paquete si la cuenta no
    tiene). Se conservó: es comportamiento existente. Anotado para revisar aparte.
- No hay columna de folio en `ordenes`: el folio visible son los 6 primeros caracteres del uuid
  (`ui.folio`), que no cambian.

## Componentes creados o modificados

| Archivo | Qué es |
|---|---|
| `css/01-base.css` | tokens (marca, superficies, estados con variantes `-suave`/`-texto`, espacios, radios, sombras, tipografía, alturas) y armazón |
| `css/02-componentes.css` | botones (5 variantes, 3 tamaños, cargando), campos, buscador, panel, insignias, chips, segmentado, métricas, tabla, cantidad, estados, toasts, diálogo, catálogo, paquete/renglón, configurador |
| `css/03-pantallas.css` | login, panel, mesas, cuentas, seguimiento, POS, para llevar, vista de comanda |
| `js/core/ui.js` (nuevo) | iconos de trazo (estilo Lucide, dibujados en el archivo), `esc`, `dinero`, `hora`, `folio`, toasts, `confirmar`/`alerta`/`dialogo`, `abrirModal` con foco atrapado, `ocupado` |
| `js/core/shell.js` (nuevo) | navegación por grupos (General / Operaciones) solo con módulos existentes; plegable; cajón en ≤860 px |
| `js/core/catalogo.js` (nuevo) | buscador, categorías (Gorditas primero), rejilla, adición rápida de gordita, diálogo de producto rápido |
| `js/core/orden.js` (nuevo) | modelo de presentación de la orden: origen, estado, qué lleva cada renglón; lo usan seguimiento, panel y comanda (y un KDS futuro) |
| `js/core/comanda.js` (nuevo) | formato de 32 columnas, envío por `iframe` + `print()`, confirmación del operador, reimpresión marcada |
| `js/core/gordita.js` | **precio sin cambios**; el panel pasó a configurador de dos columnas con cantidad, resumen, desglose y edición |
| `js/core/datos.js` | errores por toast; `ordenesAbiertasResumen()` reemplaza a `ordenesLocalesAbiertas()` (ya sin consumidores) |
| `js/core/sesion.js` | cerrar sesión borra solo las llaves de sesión, no las del equipo |
| 8 `.html` y 8 `js/pantallas/*.js` | reescritos sobre el armazón y los componentes |
| `img/logo.png` (nuevo) | copia reducida de `Logo2.png` (el original no se tocó) |
| `.claude/launch.json` | configuración `gorditas-pos-alterno` (puerto 5510): el 5500 lo ocupaba otro proceso |

## Decisiones técnicas

- **Sin dependencias nuevas.** Iconos dibujados en `ui.js` (no CDN de Lucide), Inter solo si
  está instalada.
- **Versión en las rutas** (`?v=2026-12-12`) de los `.css`/`.js` propios: sin esto el navegador
  del POS podía cargar un `datos.js` viejo con un `.html` nuevo.
- **Adición rápida de gordita**: botón "+ Maíz" (nombre tomado del catálogo) que agrega la
  elección con la que ya abría el panel: primera tortilla, ese guiso, sin extras ni nota. Es una
  configuración válida con el precio de `armarPrecio`. La tarjeta sigue abriendo el configurador.
- **Guisos sin paso "Combinar"**: todos en una rejilla; el original preseleccionado; el máximo y
  el mínimo salen de `modificador_grupos`. Al llegar al máximo se deshabilitan los demás con el
  motivo. La comisión se muestra como "+$2 sola" porque solo aplica si es el único guiso.
- **Cantidad en el configurador**: reutiliza `orden_items.cantidad`, que ya existía y ya usaban
  los botones ±. En `tomar-orden` dos gorditas iguales se juntan (misma `clave`, como antes).
- **Editar una gordita**: solo en `tomar-orden` (antes de guardar). En el cobro no, porque
  cambiaría `orden_item_modificadores` de un renglón ya guardado (borrar e insertar, no atómico).
  Ahí se elimina y se vuelve a agregar.
- **Recibido y cambio** solo se muestran con efectivo; la validación ya era solo para efectivo.
- **Seleccionar para cobrar**: al agregar o quitar productos ya no se pierde lo que estaba
  marcado; después de cobrar, todo lo pendiente vuelve a quedar marcado (como antes).
- **Panel**: "Órdenes de hoy" se renombró "Órdenes cobradas hoy" (misma definición: cuentas con
  cobro hoy). Se agregaron "Por preparar" y "Cobros de hoy por método", ambos con datos reales.

## Comandas e impresión: lo que se hizo y lo que falta

Hecho:
- La comanda sale de la orden **guardada** (se relee de la base), nunca del carrito.
- Formato: encabezado, folio, origen, hora, cliente, paquetes, cantidad, gordita simple o
  combinada, tortilla, guisos, extras, nota por renglón, excepciones y notas generales, total de
  gorditas. Sin precios ni pago. Probado: ninguna línea pasa de 32 columnas.
- Al guardar una orden se ofrece "Imprimir comanda"; también desde el cobro y desde Pedidos (con
  vista previa).
- El navegador no informa si el papel salió: después de imprimir se le pregunta al operador. Solo
  con "Sí, salió" se registra. "No salió" o cancelar no cuentan.
- Reimpresión: pide confirmación, avisa si la orden cambió desde la última vez y sale marcada
  `REIMPRESIÓN · COPIA n · NO PREPARAR DE NUEVO` con la hora original.
- Un fallo de impresión no toca la orden.

Pendiente (necesita decisión o hardware):
1. **Prueba física** en la `PV-IMP-58MM-SC`: ancho real (se asumió área de 48 mm y 32
   columnas, en `comandas.PAPEL`), tamaño de letra, acentos, avance y corte. No se pudo hacer
   desde aquí.
2. **Impresión silenciosa** (sin diálogo): con el navegador no se puede; requeriría Chrome en
   modo `--kiosk-printing` con la térmica como predeterminada, o un agente local (ESC/POS).
   Es una decisión de infraestructura: no se hizo.
3. **Registro en la base**: hoy el registro de impresiones es por equipo (`localStorage`,
   3 días). Para que sea compartido e idempotente haría falta una tabla `comandas_impresas`
   (orden, número de copia, huella, empleado, fecha) y su RPC: cambio de esquema, requiere plan
   y aprobación.
4. **Cambios después de imprimir**: hoy la reimpresión trae la orden completa marcada como copia.
   Falta decidir con el negocio entre (a) comanda de modificación solo con altas/bajas o (b)
   comanda actualizada que sustituye a la anterior. No se implementó ninguna.
5. **Ticket de venta** para el cliente: no existe; es un documento aparte de la comanda.

## Pruebas realizadas

Sin pruebas automatizadas en el repo. Se hizo:

- `node --check` de los 17 scripts de `js/`: sin errores.
- Navegador (vista previa en `localhost:5510`) con **todas las escrituras bloqueadas**: un
  interceptor de `fetch` respondía 403 a todo lo que no fuera GET. Datos reales de lectura
  (empleado 1001, mesa 2, la orden abierta de Alejandra Rocha). **No se escribió nada en la base.**

| Qué | Resultado |
|---|---|
| Login: campos vacíos | mensaje en el formulario, foco al campo que falta |
| Panel | $93.00 de ventas, 1 orden cobrada, 1/4 mesas, tabla de abiertas y cobros por método |
| Catálogo | 7 categorías, Gorditas activa al abrir, 16 gorditas; búsqueda |
| Configurador: precios | rajas $14, rajas+queso $14 (pareja), puro queso $16, rajas+frijoles rojos $14, tres guisos $16, de harina $17, + pico $19, ×3 = $57 (coinciden con `reglas-negocio.md`) |
| Configurador: límites | con 3 guisos se deshabilitan los otros 13 con el motivo; no deja quitar el último |
| Edición | precarga lo que lleva; al dejarla igual a otra del paquete se juntan; Escape no cambia nada |
| Guardar orden | sin nombre y sin mesa: marca el campo; doble clic = **un solo** POST; al fallar, el carrito queda intacto |
| Cobro | validación de efectivo insuficiente; tarjeta oculta recibido/cambio; doble clic = **un solo** `cobrar_items`; confirmación al eliminar |
| Para llevar | doble clic = un solo POST |
| Comanda | vista previa; impresión simulada (se interceptó `print()`), confirmación, registro, reimpresión marcada; "No salió" no registra |
| Resoluciones | 1024×768, 1280×800, 1366×768, 1920×1080, 768×1024 y 375×812: sin desborde horizontal; total y acción principal visibles en tomar-orden, pos y configurador |
| Móvil | barra lateral como cajón; POS alterna catálogo/orden; configurador a pantalla completa con pie fijo |

No verificado:
- Guardar una orden, cobrar y marcar lista **de verdad** (escriben en la base de producción): lo
  tiene que probar una persona desde la app.
- Login correcto (necesita la contraseña real).
- Impresión en la impresora física.

## Errores detectados y corregidos durante el trabajo

- El catálogo se desbordaba a lo ancho (tarjetas sin `min-width: 0`).
- El botón rápido tapaba el texto de la tarjeta de gordita.
- Los avisos al agregar productos tapaban el total y "Guardar orden": se quitaron y los toasts
  se movieron arriba a la derecha.
- En 1366×768 la lista del cobro quedaba de ~90 px: se compactaron encabezado y pago (ahora
  ~290 px).
- "hace 460 h" en pedidos viejos: ahora se cuenta en días.

## Extensión futura (documentada, no implementada)

Navegación prevista en `shell.js` cuando existan las pantallas: Operaciones › Caja; Administración
(productos, inventarios, compras, proveedores, empleados); Dirección (reportes, finanzas,
sucursales, auditoría). Un KDS leería `modeloOrden.paraCocina()`; no se construyó.
