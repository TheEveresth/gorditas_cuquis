// Catálogos de administración (plan 017). Solo con el permiso `catalogos`
// (plan 018): el menú no la muestra a quien no lo tiene, y si llega a mano la
// pantalla no pinta nada. Lo que de verdad lo impide es la base: cada guardado
// va a una RPC admin_* que revisa el token de la sesión y el permiso.
//
// Nada se borra, se desactiva: las órdenes pasadas citan estos registros.

const $ = id => document.getElementById(id);

let categorias = [];
let productos = [];
let mesas = null;   // se carga la primera vez que se abre la pestaña
let gordita = null; // { grupos, opciones, parejas }, igual
let seccionGordita = "guiso"; // subpestaña visible: la clave del grupo o "parejas"

// ---------- arranque ----------

// sesion.js ya manda a otra pantalla sin el permiso; esto evita pintar y consultar mientras.
if (!tienePermiso("catalogos")) {
  $("sinAcceso").innerHTML = ui.vacio(
    "Solo un administrador puede ver los catálogos",
    "Entra con un usuario administrador para dar de alta o cambiar productos.",
    "alerta"
  );
  $("sinAcceso").classList.remove("oculto");
} else {
  $("contenido").classList.remove("oculto");
  cargarProductos();
}

// ---------- pestañas ----------

const PESTANAS = [
  { tab: "tabProductos", panel: "panelProductos" },
  { tab: "tabCategorias", panel: "panelCategorias" },
  { tab: "tabGordita", panel: "panelGordita" },
  { tab: "tabMesas", panel: "panelMesas" }
];

function abrirPestana(tabId) {
  PESTANAS.forEach(({ tab, panel }) => {
    const activa = tab === tabId;
    $(tab).setAttribute("aria-selected", String(activa));
    $(tab).tabIndex = activa ? 0 : -1;
    $(panel).classList.toggle("oculto", !activa);
  });
  if (tabId === "tabMesas" && !mesas) cargarMesas();
  if (tabId === "tabGordita" && !gordita) cargarGordita();
}

PESTANAS.forEach(({ tab }) => $(tab).addEventListener("click", () => abrirPestana(tab)));

// Flechas entre pestañas, como pide el patrón de tablist.
document.querySelector("[role=tablist]").addEventListener("keydown", e => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const i = PESTANAS.findIndex(p => p.tab === document.activeElement.id);
  if (i < 0) return;
  const siguiente = PESTANAS[(i + (e.key === "ArrowRight" ? 1 : PESTANAS.length - 1)) % PESTANAS.length].tab;
  abrirPestana(siguiente);
  $(siguiente).focus();
});

// Si la base dice que el token ya no sirve, no tiene caso reintentar.
async function sesionVencida() {
  await ui.alerta("Tu sesión venció. Vuelve a entrar para seguir.", { titulo: "Sesión vencida", tono: "aviso" });
  cerrarSesion();
}

// ---------- utilidades ----------

// Para buscar sin importar acentos ni mayúsculas: "jamaica" encuentra "Jamaica".
const normal = texto => String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const nombreCategoria = id => {
  const c = categorias.find(x => x.id === id);
  if (!c) return "Sin categoría";
  const padre = c.padre_id ? categorias.find(x => x.id === c.padre_id) : null;
  return padre ? `${padre.nombre} › ${c.nombre}` : c.nombre;
};

// Opciones de categoría: cada principal seguida de sus subcategorías.
// `incluirInactivas` solo para el filtro; al guardar se elige entre activas,
// salvo la que ya tiene el producto.
function opcionesCategorias({ seleccionada = "", incluirInactivas = false } = {}) {
  const visible = c => incluirInactivas || c.activa || c.id === seleccionada;
  const principales = categorias.filter(c => !c.padre_id && visible(c));

  return principales.map(p => {
    const hijas = categorias.filter(c => c.padre_id === p.id && visible(c));
    const opcion = (c, sangria) =>
      `<option value="${c.id}" ${c.id === seleccionada ? "selected" : ""}>${sangria}${ui.esc(c.nombre)}${c.activa ? "" : " (inactiva)"}</option>`;
    return opcion(p, "") + hijas.map(h => opcion(h, "   ")).join("");
  }).join("");
}

// ---------- productos: carga y lista ----------

async function cargarProductos() {
  const [cats, prods] = await Promise.all([datos.categoriasAdmin(), datos.productosAdmin()]);

  if (!cats || !prods) {
    $("listaProductos").innerHTML = ui.vacio("No se pudo cargar el catálogo", "Revisa la conexión y vuelve a abrir la pantalla.", "alerta");
    return;
  }

  categorias = cats;
  productos = prods;

  const filtro = $("filtroCategoria");
  const elegida = filtro.value;
  filtro.innerHTML = `<option value="">Todas las categorías</option>${opcionesCategorias({ seleccionada: elegida, incluirInactivas: true })}`;

  pintarProductos();
  pintarCategorias();
}

function productosFiltrados() {
  const texto = normal($("buscarProducto").value.trim());
  const categoria = $("filtroCategoria").value;
  const estado = $("filtroEstado").value;

  // Una categoría principal incluye a sus subcategorías.
  const enCategoria = id => !categoria || id === categoria
    || categorias.some(c => c.id === id && c.padre_id === categoria);

  return productos.filter(p =>
    (estado === "todos" || (estado === "activos") === Boolean(p.activo))
    && enCategoria(p.categoria_id)
    && (!texto || normal(p.nombre).includes(texto))
  );
}

function pintarProductos() {
  const lista = productosFiltrados();
  const n = lista.length;
  $("conteoProductos").textContent = `${n} ${n === 1 ? "producto" : "productos"}`;

  if (!n) {
    $("listaProductos").innerHTML = ui.vacio("Sin productos", "Ninguno cumple con la búsqueda o los filtros.", "buscar");
    return;
  }

  $("listaProductos").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Categoría</th>
            <th scope="col" class="num">Precio</th>
            <th scope="col" class="num">Empleado</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${lista.map(p => `
            <tr class="${p.activo ? "" : "catalogos-inactivo"}">
              <td>
                <strong>${ui.esc(p.nombre)}</strong>
                ${p.grupos_modificadores ? '<span class="insignia insignia-marca insignia-sin-punto">Con guisos</span>' : ""}
              </td>
              <td class="texto-tenue">${ui.esc(nombreCategoria(p.categoria_id))}</td>
              <td class="num importe">${ui.dinero(p.precio_venta)}</td>
              <td class="num importe texto-tenue">${ui.dinero(p.precio_empleado)}</td>
              <td><span class="insignia ${p.activo ? "insignia-exito" : ""}">${p.activo ? "Activo" : "Inactivo"}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${p.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn ${p.activo ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${p.id}">
                  ${p.activo ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

["buscarProducto", "filtroCategoria", "filtroEstado"].forEach(id => {
  $(id).addEventListener(id === "buscarProducto" ? "input" : "change", pintarProductos);
});

$("listaProductos").addEventListener("click", e => {
  const editar = e.target.closest("button[data-editar]");
  if (editar) {
    abrirProducto(productos.find(p => p.id === editar.dataset.editar));
    return;
  }

  const activar = e.target.closest("button[data-activar]");
  if (activar) {
    ui.ocupado(activar, () => cambiarActivo(productos.find(p => p.id === activar.dataset.activar)));
  }
});

// ---------- productos: activar o desactivar ----------

async function cambiarActivo(producto) {
  if (!producto) return;
  const activar = !producto.activo;

  const ok = await ui.confirmar(
    activar
      ? `"${producto.nombre}" vuelve a salir en Nueva orden y en el cobro.`
      : `"${producto.nombre}" deja de salir en Nueva orden y en el cobro. Lo que ya está capturado en una cuenta no cambia.`,
    {
      titulo: activar ? "¿Activar el producto?" : "¿Desactivar el producto?",
      aceptar: activar ? "Activar" : "Desactivar",
      peligro: !activar
    }
  );
  if (!ok) return;

  const resultado = await datos.adminGuardarProducto(empleado.token, { ...producto, activo: activar });

  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  ui.toast(`${producto.nombre}: ${activar ? "activado" : "desactivado"}`, "exito");
  await cargarProductos();
}

// ---------- productos: alta y cambio ----------

const fondoProd = $("modalProducto");
const formProd = fondoProd.querySelector("form");
let cerrarProd = null;
let productoEditado = null;

fondoProd.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarProd && cerrarProd()));

$("btnNuevoProducto").addEventListener("click", () => abrirProducto(null));

// Error dentro de un diálogo: el mensaje abajo y el campo marcado.
function errorEnDialogo(form, idError, texto, campo) {
  const el = $(idError);
  el.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
  el.classList.toggle("oculto", !texto);
  form.querySelectorAll("[aria-invalid]").forEach(c => c.removeAttribute("aria-invalid"));
  if (campo) {
    campo.setAttribute("aria-invalid", "true");
    campo.focus();
  }
}

const errorProducto = (texto, campo) => errorEnDialogo(formProd, "prodError", texto, campo);

// Activar o desactivar cualquier registro: confirma, guarda y avisa.
// El error de la base (p. ej. "tiene productos activos") sale en un aviso y no cambia nada.
async function confirmarActivo({ nombre, activar, titulo, mensaje, guardar, recargar, femenino = true }) {
  const ok = await ui.confirmar(mensaje, {
    titulo,
    aceptar: activar ? "Activar" : "Desactivar",
    peligro: !activar
  });
  if (!ok) return;

  const resultado = await guardar();
  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  const terminacion = femenino ? "a" : "o";
  ui.toast(`${nombre}: ${activar ? "activad" : "desactivad"}${terminacion}`, "exito");
  await recargar();
}

function abrirProducto(producto) {
  productoEditado = producto;
  const filtro = $("filtroCategoria").value;

  $("prodTitulo").textContent = producto ? "Editar producto" : "Nuevo producto";
  $("prodNombre").value = producto ? producto.nombre : "";
  $("prodCategoria").innerHTML = `<option value="">Elige una categoría</option>${opcionesCategorias({ seleccionada: producto ? producto.categoria_id : filtro })}`;
  $("prodPrecio").value = producto ? Number(producto.precio_venta).toFixed(2) : "";
  $("prodPrecioEmpleado").value = producto ? Number(producto.precio_empleado).toFixed(2) : "";
  $("prodGordita").classList.toggle("oculto", !(producto && producto.grupos_modificadores));
  errorProducto("");

  cerrarProd = ui.abrirModal(fondoProd, { foco: "#prodNombre" });
}

// El precio para empleado arranca igual al de venta en un alta, si no se ha escrito.
$("prodPrecio").addEventListener("change", () => {
  if (!productoEditado && !$("prodPrecioEmpleado").value) {
    $("prodPrecioEmpleado").value = $("prodPrecio").value;
  }
});

$("prodNombre").addEventListener("blur", e => {
  e.target.value = e.target.value.replace(/\s+/g, " ").trim();
});

formProd.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarProducto"), guardarProducto);
});

// Lee un precio del campo: número, cero o más, con dos decimales. null si no sirve.
function leerPrecio(campo) {
  const valor = campo.value.trim();
  if (valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

async function guardarProducto() {
  const nombre = $("prodNombre").value.replace(/\s+/g, " ").trim();
  const categoria = $("prodCategoria").value;
  const precio = leerPrecio($("prodPrecio"));
  const precioEmpleado = leerPrecio($("prodPrecioEmpleado"));

  if (!nombre) return errorProducto("Escribe el nombre del producto.", $("prodNombre"));
  if (!categoria) return errorProducto("Elige una categoría.", $("prodCategoria"));
  if (precio === null) return errorProducto("Escribe un precio de venta válido (cero o más).", $("prodPrecio"));
  if (precioEmpleado === null) return errorProducto("Escribe un precio para empleado válido (cero o más).", $("prodPrecioEmpleado"));

  const resultado = await datos.adminGuardarProducto(empleado.token, {
    id: productoEditado ? productoEditado.id : null,
    nombre,
    categoria_id: categoria,
    precio_venta: precio,
    precio_empleado: precioEmpleado,
    activo: productoEditado ? productoEditado.activo : true
  });

  if (resultado.sesionVencida) {
    cerrarProd();
    return sesionVencida();
  }
  if (resultado.error) return errorProducto(resultado.error);

  cerrarProd();
  ui.toast(productoEditado ? `${nombre}: guardado` : `${nombre}: dado de alta`, "exito");
  await cargarProductos();
}

// ---------- categorías: lista ----------

// Productos activos que cuelgan directo de la categoría (lo que revisa la base al desactivar).
const productosActivosEn = id => productos.filter(p => p.categoria_id === id && p.activo).length;

function pintarCategorias() {
  const estado = $("filtroEstadoCategoria").value;
  const pasa = c => estado === "todos" || (estado === "activos") === Boolean(c.activa);

  // Cada principal seguida de sus subcategorías, para que se lea el árbol.
  const filas = [];
  categorias.filter(c => !c.padre_id).forEach(p => {
    if (pasa(p)) filas.push(p);
    categorias.filter(c => c.padre_id === p.id && pasa(c)).forEach(h => filas.push(h));
  });

  const n = filas.length;
  $("conteoCategorias").textContent = `${n} ${n === 1 ? "categoría" : "categorías"}`;

  if (!n) {
    $("listaCategorias").innerHTML = ui.vacio("Sin categorías", "Ninguna cumple con el filtro.", "buscar");
    return;
  }

  $("listaCategorias").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            <th scope="col">Cuelga de</th>
            <th scope="col" class="num">Productos activos</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${filas.map(c => {
            const padre = c.padre_id ? categorias.find(x => x.id === c.padre_id) : null;
            return `
            <tr class="${c.activa ? "" : "catalogos-inactivo"}">
              <td class="${padre ? "catalogos-hija" : ""}"><strong>${ui.esc(c.nombre)}</strong></td>
              <td class="texto-tenue">${padre ? ui.esc(padre.nombre) : "Principal"}</td>
              <td class="num">${productosActivosEn(c.id)}</td>
              <td><span class="insignia ${c.activa ? "insignia-exito" : ""}">${c.activa ? "Activa" : "Inactiva"}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${c.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn ${c.activa ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${c.id}">
                  ${c.activa ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

$("filtroEstadoCategoria").addEventListener("change", pintarCategorias);

$("listaCategorias").addEventListener("click", e => {
  const editar = e.target.closest("button[data-editar]");
  if (editar) {
    abrirCategoria(categorias.find(c => c.id === editar.dataset.editar));
    return;
  }

  const activar = e.target.closest("button[data-activar]");
  if (!activar) return;
  const c = categorias.find(x => x.id === activar.dataset.activar);
  if (!c) return;

  ui.ocupado(activar, () => confirmarActivo({
    nombre: c.nombre,
    activar: !c.activa,
    titulo: c.activa ? "¿Desactivar la categoría?" : "¿Activar la categoría?",
    mensaje: c.activa
      ? `"${c.nombre}" deja de salir en Nueva orden y en el cobro.`
      : `"${c.nombre}" vuelve a salir en Nueva orden y en el cobro.`,
    guardar: () => datos.adminGuardarCategoria(empleado.token, { ...c, activa: !c.activa }),
    recargar: cargarProductos
  }));
});

// ---------- categorías: alta y cambio ----------

const fondoCat = $("modalCategoria");
const formCat = fondoCat.querySelector("form");
let cerrarCat = null;
let categoriaEditada = null;

fondoCat.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarCat && cerrarCat()));
$("btnNuevaCategoria").addEventListener("click", () => abrirCategoria(null));

const errorCategoria = (texto, campo) => errorEnDialogo(formCat, "catError", texto, campo);

function abrirCategoria(categoria) {
  categoriaEditada = categoria;
  const conHijas = Boolean(categoria) && categorias.some(c => c.padre_id === categoria.id);

  // Solo se cuelga de una principal, activa o la que ya tiene; nunca de sí misma.
  const padres = categorias.filter(c =>
    !c.padre_id && (!categoria || c.id !== categoria.id) && (c.activa || c.id === categoria?.padre_id));

  $("catTitulo").textContent = categoria ? "Editar categoría" : "Nueva categoría";
  $("catNombre").value = categoria ? categoria.nombre : "";
  $("catPadre").innerHTML = `<option value="">Ninguna: es principal</option>` + padres.map(p =>
    `<option value="${p.id}" ${p.id === categoria?.padre_id ? "selected" : ""}>${ui.esc(p.nombre)}${p.activa ? "" : " (inactiva)"}</option>`).join("");
  $("catPadre").disabled = conHijas;
  $("catConHijas").classList.toggle("oculto", !conHijas);
  errorCategoria("");

  cerrarCat = ui.abrirModal(fondoCat, { foco: "#catNombre" });
}

formCat.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarCategoria"), guardarCategoria);
});

async function guardarCategoria() {
  const nombre = $("catNombre").value.replace(/\s+/g, " ").trim();
  if (!nombre) return errorCategoria("Escribe el nombre de la categoría.", $("catNombre"));

  const resultado = await datos.adminGuardarCategoria(empleado.token, {
    id: categoriaEditada ? categoriaEditada.id : null,
    nombre,
    padre_id: $("catPadre").value || null,
    activa: categoriaEditada ? categoriaEditada.activa : true
  });

  if (resultado.sesionVencida) {
    cerrarCat();
    return sesionVencida();
  }
  if (resultado.error) return errorCategoria(resultado.error);

  cerrarCat();
  ui.toast(categoriaEditada ? `${nombre}: guardada` : `${nombre}: dada de alta`, "exito");
  await cargarProductos();
}

// ---------- mesas: lista ----------

async function cargarMesas() {
  const lista = await datos.mesasAdmin();
  if (!lista) {
    $("listaMesas").innerHTML = ui.vacio("No se pudieron cargar las mesas", "Revisa la conexión y vuelve a abrir la pestaña.", "alerta");
    return;
  }
  mesas = lista;
  pintarMesas();
}

const cuentaAbierta = m => Boolean(m.ordenes && m.ordenes.length);

function pintarMesas() {
  const estado = $("filtroEstadoMesa").value;
  const filas = mesas.filter(m => estado === "todos" || (estado === "activos") === Boolean(m.activa));
  const n = filas.length;
  $("conteoMesas").textContent = `${n} ${n === 1 ? "mesa" : "mesas"}`;

  if (!n) {
    $("listaMesas").innerHTML = ui.vacio("Sin mesas", "Ninguna cumple con el filtro.", "buscar");
    return;
  }

  $("listaMesas").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col" class="num">Número</th>
            <th scope="col">Nombre</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${filas.map(m => `
            <tr class="${m.activa ? "" : "catalogos-inactivo"}">
              <td class="num"><strong>${m.numero}</strong></td>
              <td>
                ${ui.esc(m.nombre)}
                ${cuentaAbierta(m) ? '<span class="insignia insignia-aviso insignia-sin-punto">Cuenta abierta</span>' : ""}
              </td>
              <td><span class="insignia ${m.activa ? "insignia-exito" : ""}">${m.activa ? "Activa" : "Inactiva"}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${m.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn ${m.activa ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${m.id}">
                  ${m.activa ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

$("filtroEstadoMesa").addEventListener("change", pintarMesas);

$("listaMesas").addEventListener("click", e => {
  const editar = e.target.closest("button[data-editar]");
  if (editar) {
    abrirMesa(mesas.find(m => m.id === editar.dataset.editar));
    return;
  }

  const activar = e.target.closest("button[data-activar]");
  if (!activar) return;
  const m = mesas.find(x => x.id === activar.dataset.activar);
  if (!m) return;

  ui.ocupado(activar, () => confirmarActivo({
    nombre: m.nombre,
    activar: !m.activa,
    titulo: m.activa ? "¿Desactivar la mesa?" : "¿Activar la mesa?",
    mensaje: m.activa
      ? `"${m.nombre}" deja de salir en el mapa de Mesas y en Nueva orden.`
      : `"${m.nombre}" vuelve a salir en el mapa de Mesas y en Nueva orden.`,
    guardar: () => datos.adminGuardarMesa(empleado.token, { ...m, activa: !m.activa }),
    recargar: cargarMesas
  }));
});

// ---------- mesas: alta y cambio ----------

const fondoMesa = $("modalMesa");
const formMesa = fondoMesa.querySelector("form");
let cerrarMesa = null;
let mesaEditada = null;

fondoMesa.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarMesa && cerrarMesa()));
$("btnNuevaMesa").addEventListener("click", () => abrirMesa(null));

const errorMesa = (texto, campo) => errorEnDialogo(formMesa, "mesaError", texto, campo);

function abrirMesa(mesa) {
  mesaEditada = mesa;
  // En un alta se propone el número que sigue al más alto.
  const siguiente = (mesas || []).reduce((max, m) => Math.max(max, m.numero), 0) + 1;

  $("mesaTitulo").textContent = mesa ? "Editar mesa" : "Nueva mesa";
  $("mesaNumero").value = mesa ? mesa.numero : siguiente;
  // El nombre por defecto se deja vacío: así sigue al número si este cambia.
  $("mesaNombre").value = mesa && mesa.nombre !== `Mesa ${mesa.numero}` ? mesa.nombre : "";
  $("mesaNombre").placeholder = `Mesa ${$("mesaNumero").value}`;
  errorMesa("");

  cerrarMesa = ui.abrirModal(fondoMesa, { foco: mesa ? "#mesaNombre" : "#mesaNumero" });
}

$("mesaNumero").addEventListener("input", () => {
  $("mesaNombre").placeholder = `Mesa ${$("mesaNumero").value}`;
});

formMesa.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarMesa"), guardarMesa);
});

async function guardarMesa() {
  const numero = Number($("mesaNumero").value);
  const nombre = $("mesaNombre").value.replace(/\s+/g, " ").trim();

  if (!Number.isInteger(numero) || numero <= 0) {
    return errorMesa("El número de mesa debe ser un entero mayor que cero.", $("mesaNumero"));
  }

  const resultado = await datos.adminGuardarMesa(empleado.token, {
    id: mesaEditada ? mesaEditada.id : null,
    numero,
    nombre,
    activa: mesaEditada ? mesaEditada.activa : true
  });

  if (resultado.sesionVencida) {
    cerrarMesa();
    return sesionVencida();
  }
  if (resultado.error) return errorMesa(resultado.error);

  cerrarMesa();
  const nombreFinal = nombre || `Mesa ${numero}`;
  ui.toast(mesaEditada ? `${nombreFinal}: guardada` : `${nombreFinal}: dada de alta`, "exito");
  await cargarMesas();
}

// ---------- gordita: guisos, tortillas, extras, combinada y parejas ----------

const PLURAL = { tortilla: "Tortillas", guiso: "Guisos", extra: "Extras" };
const grupoDe = clave => gordita.grupos.find(g => g.clave === clave);
const opcionPorId = id => gordita.opciones.find(o => o.id === id);

// La regla del grupo en palabras. No se edita aquí (spec 017): solo se explica.
function reglaGrupo(g) {
  if (g.minimo === 1 && g.maximo === 1) return "Se elige una por gordita.";
  if (g.minimo >= 1 && g.maximo) return `Se eligen de ${g.minimo} a ${g.maximo} por gordita.`;
  if (!g.minimo && !g.maximo) return "Opcionales, sin límite.";
  return `Mínimo ${g.minimo}${g.maximo ? `, máximo ${g.maximo}` : ""}.`;
}

async function cargarGordita() {
  const resultado = await datos.gorditaAdmin();
  if (!resultado) {
    $("panelGordita").innerHTML = `<section class="panel">${ui.vacio("No se pudieron cargar los guisos", "Revisa la conexión y vuelve a abrir la pestaña.", "alerta")}</section>`;
    return;
  }
  gordita = resultado;
  pintarGordita();
}

function pintarGordita() {
  const grupos = gordita.grupos.map(g => {
    const opciones = gordita.opciones.filter(o => o.grupo === g.clave);
    const activas = opciones.filter(o => o.activo).length;
    const combinada = Number(g.precio_combinada);

    return `
      <section class="panel" aria-labelledby="titulo-${g.clave}" data-seccion="${g.clave}">
        <header class="panel-cabecera catalogos-cabecera">
          <div class="catalogos-grupo">
            <h2 class="seccion-titulo" id="titulo-${g.clave}">${ui.esc(PLURAL[g.clave] || g.nombre)}</h2>
            <span class="texto-sm texto-tenue">${reglaGrupo(g)} En venta: ${activas}.</span>
          </div>
          <button type="button" class="btn btn-primario" data-nueva-opcion="${g.clave}">
            ${ui.icono("mas")}<span>Agregar ${ui.esc(g.nombre.toLowerCase())}</span>
          </button>
        </header>
        ${combinada > 0 ? `
          <div class="catalogos-combinada">
            <span>Combinada: <strong class="importe">${ui.dinero(combinada)}</strong> encima del precio base cuando lleva dos o más; en lugar de los precios adicionales.</span>
            <button type="button" class="btn btn-secundario btn-sm" data-combinada="${g.clave}">
              ${ui.icono("editar", "icono-sm")}<span>Cambiar precio</span>
            </button>
          </div>` : ""}
        ${opciones.length ? `
          <div class="tabla-contenedor">
            <table class="tabla catalogos-tabla">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Clave</th>
                  <th scope="col" class="num">Precio adicional</th>
                  <th scope="col">Estado</th>
                  <th scope="col"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                ${opciones.map(o => `
                  <tr class="${o.activo ? "" : "catalogos-inactivo"}">
                    <td><strong>${ui.esc(o.nombre)}</strong></td>
                    <td>${o.clave ? `<span class="catalogos-clave-celda">${ui.esc(o.clave)}</span>` : '<span class="texto-tenue">Sin clave</span>'}</td>
                    <td class="num importe">${Number(o.precio_delta) > 0 ? `+${ui.dinero(o.precio_delta)}` : '<span class="texto-tenue">Sin cargo</span>'}</td>
                    <td><span class="insignia ${o.activo ? "insignia-exito" : ""}">${o.activo ? "Activo" : "Inactivo"}</span></td>
                    <td class="acciones-celda">
                      <button type="button" class="btn btn-secundario btn-sm" data-editar-opcion="${o.id}">
                        ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                      </button>
                      <button type="button" class="btn ${o.activo ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar-opcion="${o.id}">
                        ${o.activo ? "Desactivar" : "Activar"}
                      </button>
                    </td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>` : ui.vacio("Sin opciones", "Agrega la primera.", "buscar")}
      </section>`;
  }).join("");

  // Parejas ordenadas por el primer guiso, para encontrarlas rápido.
  const parejas = gordita.parejas
    .map(x => ({ ...x, a: opcionPorId(x.modificador_id), b: opcionPorId(x.con_modificador_id) }))
    .filter(x => x.a && x.b)
    .sort((x, y) => x.a.nombre.localeCompare(y.a.nombre) || x.b.nombre.localeCompare(y.b.nombre));

  const seccionParejas = `
    <section class="panel" aria-labelledby="tituloParejas" data-seccion="parejas">
      <header class="panel-cabecera catalogos-cabecera">
        <div class="catalogos-grupo">
          <h2 class="seccion-titulo" id="tituloParejas">Parejas sin comisión</h2>
          <span class="texto-sm texto-tenue">Si la gordita lleva solo estos dos guisos, no se cobra combinada ni precio adicional.</span>
        </div>
        <button type="button" class="btn btn-primario" id="btnNuevaPareja">
          ${ui.icono("mas")}<span>Agregar pareja</span>
        </button>
      </header>
      ${parejas.length ? `
        <div class="tabla-contenedor">
          <table class="tabla catalogos-tabla">
            <thead>
              <tr>
                <th scope="col">Guiso</th>
                <th scope="col">Con</th>
                <th scope="col">Motivo</th>
                <th scope="col"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              ${parejas.map(x => `
                <tr>
                  <td><strong>${ui.esc(x.a.nombre)}</strong>${x.a.activo ? "" : ' <span class="texto-tenue">(inactivo)</span>'}</td>
                  <td><strong>${ui.esc(x.b.nombre)}</strong>${x.b.activo ? "" : ' <span class="texto-tenue">(inactivo)</span>'}</td>
                  <td class="texto-tenue">${ui.esc(x.motivo || "")}</td>
                  <td class="acciones-celda">
                    <button type="button" class="btn btn-peligro-suave btn-sm" data-quitar-pareja="${x.modificador_id}|${x.con_modificador_id}">Quitar</button>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : ui.vacio("Sin parejas", "Toda gordita con dos o más guisos cobra combinada.", "buscar")}
    </section>`;

  // Una sección a la vez, como las subcategorías de Nueva orden: con todas juntas la
  // página se hace muy larga.
  const botones = [
    ...gordita.grupos.map(g => ({
      clave: g.clave,
      texto: PLURAL[g.clave] || g.nombre,
      n: gordita.opciones.filter(o => o.grupo === g.clave).length
    })),
    { clave: "parejas", texto: "Parejas sin comisión", n: parejas.length }
  ];
  if (!botones.some(b => b.clave === seccionGordita)) seccionGordita = botones[0].clave;

  const barra = `
    <div class="chips chips-sub" role="toolbar" aria-label="Sección de la gordita">
      ${botones.map(b => `
        <button type="button" class="chip" data-seccion-gordita="${b.clave}" aria-pressed="${b.clave === seccionGordita}">
          ${ui.esc(b.texto)} <span class="chip-cuenta">${b.n}</span>
        </button>`).join("")}
    </div>`;

  $("panelGordita").innerHTML = barra + grupos + seccionParejas;
  mostrarSeccionGordita();
}

function mostrarSeccionGordita() {
  $("panelGordita").querySelectorAll("[data-seccion]").forEach(el => {
    el.classList.toggle("oculto", el.dataset.seccion !== seccionGordita);
  });
  $("panelGordita").querySelectorAll("[data-seccion-gordita]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.seccionGordita === seccionGordita));
  });
}

$("panelGordita").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;

  if (b.dataset.seccionGordita) {
    seccionGordita = b.dataset.seccionGordita;
    return mostrarSeccionGordita();
  }
  if (b.dataset.nuevaOpcion) return abrirOpcion(null, b.dataset.nuevaOpcion);
  if (b.dataset.editarOpcion) {
    const o = opcionPorId(b.dataset.editarOpcion);
    return o && abrirOpcion(o, o.grupo);
  }
  if (b.dataset.combinada) return abrirCombinada(b.dataset.combinada);
  if (b.id === "btnNuevaPareja") return abrirPareja();

  if (b.dataset.activarOpcion) {
    const o = opcionPorId(b.dataset.activarOpcion);
    if (!o) return;
    const lugar = "el panel de la gordita en Nueva orden y en el cobro";
    ui.ocupado(b, () => confirmarActivo({
      nombre: o.nombre,
      activar: !o.activo,
      femenino: false,
      titulo: o.activo ? `¿Desactivar ${o.nombre}?` : `¿Activar ${o.nombre}?`,
      mensaje: o.activo
        ? `Deja de salir en ${lugar}. Lo ya capturado no cambia.`
        : `Vuelve a salir en ${lugar}.`,
      guardar: () => datos.adminGuardarModificador(empleado.token, { ...o, activo: !o.activo }),
      recargar: cargarGordita
    }));
    return;
  }

  if (b.dataset.quitarPareja) {
    const [a, c] = b.dataset.quitarPareja.split("|");
    ui.ocupado(b, () => quitarPareja(opcionPorId(a), opcionPorId(c)));
  }
});

// ---------- gordita: alta y cambio de una opción ----------

const fondoOpc = $("modalOpcion");
const formOpc = fondoOpc.querySelector("form");
let cerrarOpc = null;
let opcionEditada = null;
let grupoOpcion = null;

fondoOpc.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarOpc && cerrarOpc()));
const errorOpcion = (texto, campo) => errorEnDialogo(formOpc, "opcError", texto, campo);

function abrirOpcion(opcion, clave) {
  opcionEditada = opcion;
  grupoOpcion = clave;
  const g = grupoDe(clave);
  const nombreGrupo = g.nombre.toLowerCase();

  $("opcTitulo").textContent = opcion ? `Editar ${nombreGrupo}` : `Agregar ${nombreGrupo}`;
  $("opcNombre").value = opcion ? opcion.nombre : "";
  $("opcPrecio").value = opcion ? Number(opcion.precio_delta).toFixed(2) : "0.00";
  $("opcClave").value = opcion?.clave || "";
  $("opcRegla").textContent = Number(g.precio_combinada) > 0
    ? "El precio adicional solo se cobra si es el único guiso; con dos o más se cobra la combinada."
    : "El precio adicional se suma al precio base de la gordita.";
  errorOpcion("");

  cerrarOpc = ui.abrirModal(fondoOpc, { foco: "#opcNombre" });
}

// La clave se guarda en mayúsculas: se ve así desde que se escribe.
$("opcClave").addEventListener("input", e => {
  const campo = e.target;
  const pos = campo.selectionStart;
  campo.value = campo.value.toUpperCase();
  campo.setSelectionRange(pos, pos);
});

formOpc.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarOpcion"), guardarOpcion);
});

async function guardarOpcion() {
  const nombre = $("opcNombre").value.replace(/\s+/g, " ").trim();
  const precio = leerPrecio($("opcPrecio"));
  const clave = $("opcClave").value.trim().toUpperCase();

  if (!nombre) return errorOpcion("Escribe el nombre.", $("opcNombre"));
  if (precio === null) return errorOpcion("Escribe un precio adicional válido (cero o más).", $("opcPrecio"));
  if (clave && !/^[A-Z0-9]{1,4}$/.test(clave)) {
    return errorOpcion("La clave lleva de 1 a 4 letras o números, sin espacios ni acentos.", $("opcClave"));
  }
  const repetida = gordita.opciones.find(o => o.grupo === grupoOpcion && o.clave === clave && o.id !== opcionEditada?.id);
  if (clave && repetida) return errorOpcion(`La clave ${clave} ya la usa ${repetida.nombre}.`, $("opcClave"));

  const resultado = await datos.adminGuardarModificador(empleado.token, {
    id: opcionEditada ? opcionEditada.id : null,
    grupo: grupoOpcion,
    nombre,
    precio_delta: precio,
    activo: opcionEditada ? opcionEditada.activo : true,
    clave
  });

  if (resultado.sesionVencida) {
    cerrarOpc();
    return sesionVencida();
  }
  if (resultado.error) return errorOpcion(resultado.error);

  cerrarOpc();
  ui.toast(opcionEditada ? `${nombre}: guardado` : `${nombre}: dado de alta`, "exito");
  await cargarGordita();
}

// ---------- gordita: precio de la combinada ----------

const fondoComb = $("modalCombinada");
const formComb = fondoComb.querySelector("form");
let cerrarComb = null;
let grupoCombinada = null;

fondoComb.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarComb && cerrarComb()));
const errorCombinada = (texto, campo) => errorEnDialogo(formComb, "combError", texto, campo);

function abrirCombinada(clave) {
  grupoCombinada = clave;
  $("combPrecio").value = Number(grupoDe(clave).precio_combinada).toFixed(2);
  errorCombinada("");
  cerrarComb = ui.abrirModal(fondoComb, { foco: "#combPrecio" });
}

formComb.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarCombinada"), guardarCombinada);
});

async function guardarCombinada() {
  const precio = leerPrecio($("combPrecio"));
  if (!precio) return errorCombinada("El precio de la combinada debe ser mayor que cero.", $("combPrecio"));

  const resultado = await datos.adminGuardarPrecioCombinada(empleado.token, grupoCombinada, precio);

  if (resultado.sesionVencida) {
    cerrarComb();
    return sesionVencida();
  }
  if (resultado.error) return errorCombinada(resultado.error);

  cerrarComb();
  ui.toast(`Combinada: ${ui.dinero(precio)}`, "exito");
  await cargarGordita();
}

// ---------- gordita: parejas sin comisión ----------

const fondoPar = $("modalPareja");
const formPar = fondoPar.querySelector("form");
let cerrarPar = null;

fondoPar.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarPar && cerrarPar()));
const errorPareja = (texto, campo) => errorEnDialogo(formPar, "parError", texto, campo);

function abrirPareja() {
  const guisos = gordita.opciones.filter(o => o.grupo === "guiso" && o.activo);
  const opciones = `<option value="">Elige un guiso</option>` +
    guisos.map(o => `<option value="${o.id}">${ui.esc(o.nombre)}</option>`).join("");

  $("parA").innerHTML = opciones;
  $("parB").innerHTML = opciones;
  $("parMotivo").value = "";
  errorPareja("");

  cerrarPar = ui.abrirModal(fondoPar, { foco: "#parA" });
}

formPar.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarPareja"), guardarPareja);
});

async function guardarPareja() {
  const a = $("parA").value;
  const b = $("parB").value;
  const motivo = $("parMotivo").value.replace(/\s+/g, " ").trim();

  if (!a) return errorPareja("Elige el primer guiso.", $("parA"));
  if (!b) return errorPareja("Elige el segundo guiso.", $("parB"));
  if (a === b) return errorPareja("Elige dos guisos distintos.", $("parB"));
  if (!motivo) return errorPareja("Escribe el motivo.", $("parMotivo"));

  const resultado = await datos.adminAgregarPareja(empleado.token, a, b, motivo);

  if (resultado.sesionVencida) {
    cerrarPar();
    return sesionVencida();
  }
  if (resultado.error) return errorPareja(resultado.error);

  cerrarPar();
  ui.toast(`Pareja agregada: ${opcionPorId(a).nombre} con ${opcionPorId(b).nombre}`, "exito");
  await cargarGordita();
}

async function quitarPareja(a, b) {
  if (!a || !b) return;

  const ok = await ui.confirmar(
    `Desde ahora, una gordita con solo ${a.nombre} y ${b.nombre} cobra combinada.`,
    { titulo: "¿Quitar la pareja?", aceptar: "Quitar", peligro: true }
  );
  if (!ok) return;

  const resultado = await datos.adminQuitarPareja(empleado.token, a.id, b.id);
  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  ui.toast(`Pareja quitada: ${a.nombre} con ${b.nombre}`, "exito");
  await cargarGordita();
}
