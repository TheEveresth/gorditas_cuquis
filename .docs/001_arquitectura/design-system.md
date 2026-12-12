# Design System — Cuquis ERP

Guía corta para que una pantalla nueva se vea y se comporte como las demás. El código manda: si
esta guía y `css/` difieren, gana `css/` y se corrige aquí.

Dirección visual (aprobada en `.docs/CUQUIS_ERP_REFACTOR_v1.1.md`): ERP corporativo con identidad
gastronómica sutil. Fondo gris muy claro, superficies blancas, navegación espresso, naranja
tostado como acento. Sin degradados, sin sombras fuertes, sin emojis como iconos.

## Dónde vive cada cosa

| Pieza | Archivo | Qué trae |
|---|---|---|
| Tokens | `css/01-base.css` (`:root`) | colores, espacios, radios, sombras, tipografía, alturas |
| Armazón | `css/01-base.css` + `js/core/shell.js` | barra lateral, barra superior, `.page` |
| Componentes | `css/02-componentes.css` | lo que se repite en dos o más pantallas |
| Pantallas | `css/03-pantallas.css` | layout de una sola pantalla |
| JS de interfaz | `js/core/ui.js` | iconos, toasts, diálogos, formato, anti doble clic |

## Tokens

| Token | Valor | Uso |
|---|---|---|
| `--color-sidebar` | `#30231F` | navegación espresso, chip seleccionado |
| `--color-marca` | `#D97724` | acento de marca, bordes de selección, foco |
| `--color-accion` | `#B45309` | botón principal con texto blanco (contraste 5:1) |
| `--color-accion-hover` | `#92400E` | hover / presionado |
| `--color-marca-suave` | `#FFF0E0` | fondo de lo seleccionado |
| `--color-fondo` | `#F7F8FA` | fondo general |
| `--color-superficie` | `#FFFFFF` | paneles, tarjetas, diálogos |
| `--color-texto` / `-2` | `#252A34` / `#5D6679` | texto principal / secundario |
| `--color-borde` | `#E2E5E9` | divisores |
| `--color-exito` / `aviso` / `info` / `peligro` | ver `:root` | cada uno con `-suave` (fondo) y `-texto` (texto legible) |

Espacios `--esp-1..6` = 4, 8, 12, 16, 24, 32 px. Radios 6–12 px. Controles de 44 px
(`--control-alto`), 36 px los chicos, 52 px los principales del POS.

Tipografía: Inter si está instalada en el equipo; si no, la del sistema (Segoe UI en Windows). No
se descarga de internet.

## Componentes (CSS)

| Componente | Clases | Notas |
|---|---|---|
| Botón | `.btn` + `.btn-primario` `.btn-exito` `.btn-secundario` `.btn-contorno` `.btn-fantasma` `.btn-peligro` `.btn-peligro-suave` · tamaño `.btn-sm` `.btn-lg` · `.btn-icono` `.btn-bloque` | un solo primario por zona; lo destructivo, separado y con confirmación |
| Campo | `.campo` > `.campo-etiqueta` + `.entrada` (+ `.campo-ayuda`, `.campo-error`) | etiqueta siempre visible; error con `aria-invalid="true"` |
| Buscador | `.buscador` > icono + `.entrada` | |
| Panel | `.panel` > `.panel-cabecera` / `.panel-cuerpo` / `.panel-pie` | `.tarjeta` para bloques sueltos |
| Insignia | `.insignia` + `-exito` `-aviso` `-info` `-peligro` `-marca` | **siempre con texto**; el color solo apoya |
| Chips | `.chips` > `.chip[aria-pressed]` | filtros y pestañas de paquete |
| Segmentado | `.segmentado` > `button[aria-pressed]` | tipo de pedido, método de pago |
| Métrica | `.metricas` > `.metrica` | solo con datos reales |
| Tabla | `.tabla-contenedor` > `.tabla` | `.num` para importes |
| Cantidad | `.cantidad` > botón − / valor / botón + | |
| Estados | `ui.vacio()`, `ui.cargando()`, `.aviso-linea` | nunca una pantalla en blanco |
| Diálogo | `.modal-fondo` > `.dialogo` > cabecera / cuerpo / pie | el cuerpo es lo único que se desplaza |
| Producto | `.producto` (+ `.producto-gordita`, `.producto-rapido`) | lo pinta `catalogo.js` |
| Orden | `.paquete(.activo)` > `.paquete-cabecera` + `.renglon` | `.renglon-cobro` en el cobro |
| Configurador | `.configurador` > `.config-opciones` + `.config-resumen`, `.opcion[role][aria-checked]` | lo monta `gordita.js` |

## Componentes (JavaScript)

| Para | Usar |
|---|---|
| Icono | `ui.icono("buscar")` en JS, `<span data-icono="buscar"></span>` en HTML |
| Texto del usuario en `innerHTML` | `ui.esc(texto)` — siempre |
| Dinero | `ui.dinero(monto)` → `$1,234.50` |
| Aviso pasajero | `ui.toast(mensaje, "exito" \| "error" \| "aviso" \| "info")` |
| Confirmar algo destructivo | `await ui.confirmar(mensaje, { titulo, aceptar, peligro: true })` |
| Aviso que hay que leer | `await ui.alerta(mensaje, { titulo, tono })` |
| Elegir entre acciones | `await ui.dialogo({ titulo, mensaje, acciones: [...] })` |
| Varias acciones (3 o más) | `ui.dialogo({ ..., cerrable: true })`: X arriba a la derecha en lugar de un botón "Cerrar" en el pie |
| Diálogo propio del HTML | `const cerrar = ui.abrirModal(fondo, { foco: "#campo" })` (foco atrapado, Escape, clic fuera) |
| Botón que escribe en la base | `ui.ocupado(boton, async () => ...)` — bloquea el doble clic |
| Catálogo del POS | `catalogoProductos.montar(el, { alProducto, alGordita, puedeAgregar })` |
| Producto rápido | `catalogoProductos.productoRapido(({ nombre, precio }) => ...)` |
| Configurar una gordita | `gorditas.abrir(producto, guiso, { alAgregar, edicion })` |
| Leer una orden para cocina | `modeloOrden.renglon(item)`, `modeloOrden.paraCocina(orden, paquetes, mesa)` |
| Comanda | `comandas.vistaPrevia(ordenId)`, `comandas.imprimir(ordenId)` |

## Reglas

1. Ningún hexadecimal fuera de `:root`. Si falta un color, se agrega un token.
2. Nada de `style=""` (salvo un valor que sale de los datos, como el ancho de una barra).
3. Un componente nuevo va a `02` solo si lo usan dos pantallas; si no, a `03`.
4. Táctil primero: 44 px mínimo en lo que se toca durante el servicio.
5. El POS (`tomar-orden`, `pos`) mantiene el total y la acción principal visibles en 1024×768;
   lo que se desplaza es la lista, no la pantalla.
6. Estados con texto o icono además del color. Foco visible siempre (`:focus-visible`).
7. Una pantalla nueva en el menú se agrega en `NAVEGACION` (`js/core/shell.js`) solo cuando
   existe y funciona.
