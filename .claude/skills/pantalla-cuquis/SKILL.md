---
name: pantalla-cuquis
description: >
  Contrato de una pantalla del POS Gorditas Cuquis: qué archivos la forman,
  en qué orden se cargan, dónde va cada estilo, cómo se navega entre
  pantallas, qué guarda localStorage y qué patrones se repiten al consultar
  Supabase. Incluye qué archivos leer (y cuáles no) para ahorrar contexto.
  Usar al crear una pantalla nueva, al modificar una existente, al mover algo
  de lugar entre `js/core/` y `js/pantallas/`, y cuando se hable de
  "pantalla", "página", "vista", "agregar un botón", "la hoja de estilos",
  "el layout" o "no se ve el cambio".
---

# Skill: pantallas del POS Gorditas Cuquis

Sitio estático, sin build, sin npm, sin framework. Se abre el HTML y corre.

## Las tres piezas

Una pantalla son tres cosas, y el nombre las amarra:

| Pieza | Ruta | Obligatorio |
|---|---|---|
| Marcado | `<pagina>.html` (en la raíz) | sí |
| Comportamiento | `js/pantallas/<pagina>.js` — **mismo nombre** que el html | sí |
| Estilos propios | un bloque en `css/03-pantallas.css` | solo si los necesita |

`index.html` es el login y su script es `js/pantallas/index.js`.

Las páginas viven en la raíz a propósito: son las URLs del sistema y los enlaces entre
pantallas son relativos y planos (`window.location.href = "pos.html"`).

## Orden de carga (no se cambia)

```html
<link rel="stylesheet" href="css/01-base.css?v=AAAA-MM-DD">
<link rel="stylesheet" href="css/02-componentes.css?v=AAAA-MM-DD">
<link rel="stylesheet" href="css/03-pantallas.css?v=AAAA-MM-DD">
...
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2"></script>
<script src="js/core/conexion.js?v=..."></script> <!-- define db -->
<script src="js/core/ui.js?v=..."></script>       <!-- define ui -->
<script src="js/core/datos.js?v=..."></script>    <!-- define datos -->
<script src="js/core/gordita.js?v=..."></script>  <!-- gorditas: solo tomar-orden y pos -->
<script src="js/core/catalogo.js?v=..."></script> <!-- catalogoProductos: solo tomar-orden y pos -->
<script src="js/core/orden.js?v=..."></script>    <!-- modeloOrden: tomar-orden, pos, pedidos, dashboard, historial -->
<script src="js/core/comanda.js?v=..."></script>  <!-- comandas: tomar-orden, pos, pedidos, historial -->
<script src="js/core/ticket.js?v=..."></script>   <!-- tickets: pos, historial -->
<script src="js/core/sesion.js?v=..."></script>   <!-- define empleado y cerrarSesion -->
<script src="js/core/shell.js?v=..."></script>    <!-- pinta barra lateral y superior -->
<script src="js/pantallas/<pagina>.js?v=..."></script>
```

`index.html` es la **única** que no carga `sesion.js` ni `shell.js`: `sesion.js` manda al login si
no hay empleado, y en el login daría una vuelta infinita.

El `?v=` es la fecha del último cambio. Si se edita un `.css` o `.js`, se sube la fecha en los
`.html` que lo cargan; si no, el navegador del POS puede quedarse con el archivo viejo.

## Qué da `js/core/`

| Global | De dónde sale | Qué es |
|---|---|---|
| `db` | `conexion.js` | el cliente de Supabase. **Nunca** se crea otro con `createClient`, y una pantalla no lo usa directo |
| `ui` | `ui.js` | `ui.icono()`, `ui.esc()`, `ui.dinero()`, `ui.toast()`, `ui.confirmar()`, `ui.alerta()`, `ui.dialogo()`, `ui.abrirModal()`, `ui.ocupado()`, `ui.vacio()`, `ui.folio()` |
| `datos` | `datos.js` | todas las operaciones contra la base: `datos.productosActivos()`, `datos.cobrarItems(...)` |
| `gorditas` | `gordita.js` | precio y configurador de la gordita: `gorditas.abrir(...)`, `gorditas.estandar(...)`. El precio se arma **solo** aquí |
| `catalogoProductos` | `catalogo.js` | buscador + categorías + rejilla: `catalogoProductos.montar(el, {...})`, y `productoRapido()` |
| `modeloOrden` | `orden.js` | cómo se lee una orden: origen, estado de preparación, qué lleva cada renglón |
| `comandas` | `comanda.js` | `comandas.imprimir(ordenId)`, `comandas.vistaPrevia(ordenId)`, `comandas.estado(ordenId)`, `comandas.enviar(texto, opciones)` |
| `tickets` | `ticket.js` | `tickets.vistaPrevia(ordenId, { cobro, atendio })` |
| `empleado` | `sesion.js` | el empleado de `localStorage`, con `rol`, `token`, `expira_at` y `permisos`; si no hay, le falta token o permisos, o venció, ya redirigió al login |
| `tienePermiso(clave)` | `sesion.js` | si la sesión trae ese permiso (`panel`, `catalogos`, `cancelar_pedido`…). Solo para mostrar u ocultar: lo delicado lo decide la base (plan 018) |
| `PANTALLAS`, `primeraPantalla()` | `sesion.js` | cada pantalla con el permiso que la abre. Una pantalla nueva se agrega aquí; sin permiso, `sesion.js` manda a la primera permitida |
| `cerrarSesion()` | `sesion.js` | invalida el token en la base, borra la sesión (no las preferencias del equipo) y vuelve al login |

Son scripts clásicos: un `const` del nivel superior es del script, **no** de `window`.
`typeof window.db` responde `undefined` aunque `db` exista. No sirve para comprobar si cargó.

## Lo que guarda localStorage

| Llave | Quién la pone | Quién la lee |
|---|---|---|
| `empleado` | `index.js` al entrar (`iniciar_sesion`: incluye `rol`, `token`, `expira_at`, `permisos`) | todas, vía `sesion.js` |
| `mesa` | `mesas.js` al elegir mesa | `cuentas.js`, `pos.js`, `shell.js` |
| `ordenActual` | `cuentas.js`, `pedidos.js` | `pos.js` (y la borra al cobrar) |
| `navPlegada` | `shell.js` | `shell.js`: la barra lateral plegada fuera del POS |
| `comandasImpresas` | `comanda.js` | `comanda.js`, `pedidos.js`, `pos.js`: qué comandas se confirmaron impresas en este equipo (3 días) |

`cerrarSesion()` borra solo `empleado`, `mesa` y `ordenActual`: las dos últimas llaves son del
equipo, no de la persona.

Una pantalla que necesite algo más de `localStorage` lo declara aquí antes de usarlo.

## Navegación

```
index -> dashboard -> mesas -> cuentas -> tomar-orden
                   -> pedidos -> pos
cuentas/pedidos -> pos -> (cobra) -> cuentas o pedidos
```

`pos.js` tiene su propio `volverACuentas()` porque depende de si hay `mesa`: eso es de la
pantalla, no de `core`.

## La estructura de una pantalla con sesión

```html
<body data-pantalla="mesas">            <!-- data-nav="compacta" en el POS -->
<div class="app-shell">
  <aside class="sidebar" id="sidebar" aria-label="Navegación principal"></aside>
  <div class="drawer-fondo" id="drawerFondo"></div>
  <div class="app-main">
    <header class="topbar" id="topbar">
      <div class="topbar-titulo"><h1>Título</h1><p>Subtítulo</p></div>
      <div class="topbar-acciones">...botones de la pantalla...</div>
    </header>
    <main class="page">...</main>
  </div>
</div>
```

`shell.js` llena la barra lateral y agrega a la barra superior el botón de menú y el empleado. El
menú se define en `NAVEGACION` dentro de `shell.js`: una pantalla nueva se agrega ahí. Solo
módulos que existen; nada de enlaces a pantallas que todavía no hay.

## Dónde va cada estilo

| Va en | Qué |
|---|---|
| `01-base.css` | **tokens** (`--color-*`, `--esp-*`, `--radio*`, `--texto-*`), reset, armazón |
| `02-componentes.css` | lo que usan varias pantallas: `.btn`, `.entrada`, `.panel`, `.insignia`, `.chip`, `.segmentado`, `.tabla`, `.dialogo`, `.producto`, `.paquete`, `.renglon`, `.configurador` |
| `03-pantallas.css` | lo de una sola pantalla: login, panel, mesas, seguimiento, layout del POS |

Catálogo de componentes y cómo usarlos: `.docs/001_arquitectura/design-system.md`.

Se cargan en ese orden, así que `03` le gana a `02` **por orden**, no con `!important`.
Si un ajuste necesita `!important`, está en el archivo equivocado. Para ocultar algo se usa la
clase `.oculto` (va al final de `03`).

**El atributo `style=""` del HTML le gana a cualquier regla de la hoja.** Si un elemento tiene
que poder ocultarse o cambiar desde CSS, no lleva `style`: lleva clase. Fue el bug del botón
"Mostrar/Ocultar productos" (2026-11-14): el `style="display:flex"` del `div` anulaba la regla
que lo escondía. La única excepción es un valor que sale de los datos (el ancho de una barra).

## Patrón para consultar la base

Una pantalla **no** escribe `db.from(...)` ni `db.rpc(...)`. Le pide la operación a `datos`:

```js
const productos = await datos.productosActivos();

if (!productos) return;   // datos.js ya aviso del error
```

El contrato de `js/core/datos.js`, igual en todas sus funciones:

| Tipo de operación | Devuelve | Si falla |
|---|---|---|
| lectura o alta | el dato | `null`, y ya avisó al usuario |
| cambio o borrado | `true` | `false`, y ya avisó al usuario |

Por eso en la pantalla basta `if (!x) return;`. El texto del aviso se ajusta por pantalla con el
parámetro opcional `mensaje`: `datos.ordenPorId(id, "Error al abrir cuenta")`.

**Si falta una operación, se agrega a `datos.js`**, en su sección, con un comentario de una línea
si hace algo que el nombre no dice. No se mete la consulta en la pantalla "nomás por esta vez":
ahí empieza la duplicación que esa capa vino a quitar.

- Lo que tiene que pasar completo o no pasar (cobrar, cerrar una cuenta) va en una RPC, no en
  dos llamadas seguidas: skill `supabase-cuquis`.
- Los importes se pintan con `ui.dinero()` (dos decimales, formato es-MX); los que se guardan
  los calcula la base.
- Todo texto de la base o del usuario que vaya a `innerHTML` pasa por `ui.esc()`.
- Un botón que escribe en la base se envuelve en `ui.ocupado(boton, fn)`: evita el doble envío.
- Una pantalla no lee la tabla `empleados`: no es legible desde el navegador, a propósito.

## Pantalla nueva: pasos

1. Copiar el `<head>`, el esqueleto `.app-shell` y el bloque de `<script>` de una pantalla
   parecida (`mesas.html` es la más corta). Poner `data-pantalla` y, si va en el menú, agregarla
   a `NAVEGACION` en `js/core/shell.js`.
2. Crear `js/pantallas/<pagina>.js` con el mismo nombre. Las funciones que llama el HTML con
   `onclick` tienen que ser del nivel superior del archivo.
3. Estilos propios en `03-pantallas.css`, bajo un comentario con el nombre de la pantalla.
4. Si la pantalla lee o escribe una tabla sin políticas, el permiso es un script SQL aparte y lo
   corre el usuario (skill `supabase-cuquis`). La pantalla no se "arregla" abriendo la tabla.
5. Agregarla a la tabla de pantallas de `README.md` y al árbol de `AGENTS.md`.
6. Verificarla en el navegador antes de decir que quedó (skill `verificar-cambio`).

## Para no gastar contexto

- Para tocar una pantalla basta con **dos** archivos: su `.html` y su `.js`; si además cambia lo
  que le pide a la base, `js/core/datos.js`. No hace falta leer las demás pantallas.
- Para saber qué puede pedirle el navegador a la base:
  `grep -n "  async " js/core/datos.js`. Sale más barato que leer las ocho pantallas.
- Las hojas de estilo no se leen completas: `grep -n "<selector>" css/*.css` y se lee ese rango.
  `pos.js` tampoco (es el archivo más grande): `grep -n "function " js/pantallas/pos.js` primero.
- El esquema de la base no se consulta a la base: está en
  `.docs/001_arquitectura/esquema-bd.md`. Solo se consulta Supabase cuando el dato de ahí no
  alcanza o se sospecha que cambió.
- Lo que ya se sabe del sistema está en `.docs/` y en `MEMORY.md`: leerlos sale más barato que
  volver a deducirlo del código.

## `datos.js` no es seguridad

Centralizar las consultas hace el código más limpio, no más seguro: cualquiera puede llamar a la
base por su cuenta con la llave pública de `conexion.js`. Lo que se puede hacer o no lo deciden
las políticas RLS, los `GRANT` y las RPC de la base. Skill `supabase-cuquis`.
