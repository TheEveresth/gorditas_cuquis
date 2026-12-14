// Captura de una orden, por paquetes. Todo vive en el navegador hasta
// "Guardar": ahí se escriben la orden, sus paquetes y sus renglones.
// El catálogo lo pinta js/core/catalogo.js y la gordita la arma gordita.js.
//
// Dos modos:
//   - nueva (tomar-orden.html): crea la orden.
//   - edición (tomar-orden.html?editar=<id>&volver=pedidos|cuentas|historial):
//     carga una orden abierta para agregarle productos (plan 015). Lo que ya
//     estaba se marca `existente`; al guardar se escribe solo la diferencia y
//     la comanda sale solo con lo agregado.
//     Regla del negocio: un renglón ya cobrado no se resta ni se quita, y si
//     la orden ya se sirvió (o está lista) nada de lo que ya estaba se resta.

// ==========================
// ESTADO
// ==========================
// Una sola fuente de verdad: `paquetes`. Los totales se derivan de aquí cada
// vez que se pinta; no se guardan aparte.

let paquetes = [];
let paqueteActivoId = null;
let tipoPedido = "para_llevar";
let consecutivo = 0;

// Modo edición: null en una orden nueva. Si no:
// { orden, mesa, servida, original: Map(itemDbId -> cantidad), eliminados: [], paquetesEliminados: [], volver }
let edicion = null;

// La orden ya se sirvió o está lista para entregar o cobrar.
const SERVIDA = ["servido", "listo", "entregado"];

const $ = id => document.getElementById(id);

// ==========================
// CARGAS INICIALES
// ==========================

const catalogo = catalogoProductos.montar($("catalogo"), {
  alProducto: agregarAlPaqueteActivo,
  alGordita: agregarGorditaAlCarrito,
  puedeAgregar: hayPaqueteActivo
});

async function cargarMesas() {
  const data = await datos.mesasActivas();

  if (!data) return;

  const mesaSelect = $("mesaSelect");
  mesaSelect.innerHTML = `<option value="">Elige mesa</option>`;

  data.forEach(mesa => {
    const option = document.createElement("option");
    option.value = mesa.id;
    option.textContent = `Mesa ${mesa.numero}`;
    mesaSelect.appendChild(option);
  });

  preseleccionarMesaDeContexto();
}

// Si llegamos desde una mesa (Mesas -> mesa -> Nueva orden), la orden es de
// ESA mesa: se preselecciona para no guardarla en otra por descuido
// (.docs/003_deuda/011_TomarOrdenPierdeLaMesa.md). El origen viaja en la URL y
// no en `localStorage` a propósito: la mesa que se visitó hace rato sigue
// guardada, y se colaría en un pedido para llevar.
function preseleccionarMesaDeContexto() {
  const origen = new URLSearchParams(window.location.search).get("origen");

  if (origen !== "mesa") return;

  const mesaContexto = JSON.parse(localStorage.getItem("mesa") || "null");

  if (!mesaContexto || !mesaContexto.id) return;

  const mesaSelect = $("mesaSelect");
  const existe = [...mesaSelect.options].some(o => o.value === mesaContexto.id);

  if (!existe) return;

  mesaSelect.value = mesaContexto.id;
  cambiarTipoPedido("local");
}

// ==========================
// TIPO DE PEDIDO Y DATOS DEL CLIENTE
// ==========================

function cambiarTipoPedido(tipo) {
  tipoPedido = tipo;

  $("tipoPedido").querySelectorAll("button").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.tipo === tipo));
  });

  $("grupoMesa").classList.toggle("oculto", tipo !== "local");
}

$("tipoPedido").addEventListener("click", e => {
  const btn = e.target.closest("button[data-tipo]");
  if (btn) cambiarTipoPedido(btn.dataset.tipo);
});

// Notas y excepciones van plegadas, pero se avisa cuando traen algo.
function actualizarIndicadorExtra() {
  const conInfo = $("excepciones").value.trim() || $("notas").value.trim();
  $("extraIndicador").classList.toggle("oculto", !conInfo);
}

["excepciones", "notas"].forEach(id => $(id).addEventListener("input", actualizarIndicadorExtra));

// Nombre: solo letras (con acentos y ñ) y espacios. Teléfono: solo dígitos,
// máximo 10. Se limpia al escribir o pegar; la regla vive en estas dos líneas.
const NO_LETRA = /[^\p{L}\p{M}\s]/gu;
const NO_DIGITO = /\D/g;
const TELEFONO_MAX = 10;

function limpiarCampo(input, patron, maximo) {
  const limpio = input.value.replace(patron, "").slice(0, maximo || undefined);
  if (limpio !== input.value) {
    const pos = input.selectionStart - (input.value.length - limpio.length);
    input.value = limpio;
    input.setSelectionRange(Math.max(0, pos), Math.max(0, pos));
  }
}

$("nombreCliente").addEventListener("input", () => limpiarCampo($("nombreCliente"), NO_LETRA));
$("telefonoCliente").addEventListener("input", () => limpiarCampo($("telefonoCliente"), NO_DIGITO, TELEFONO_MAX));

["nombreCliente", "mesaSelect"].forEach(id => {
  $(id).addEventListener("input", () => $(id).removeAttribute("aria-invalid"));
});

// ==========================
// PAQUETES
// ==========================

function crearPaquete() {
  consecutivo++;

  const paquete = {
    idLocal: `paquete_${Date.now()}_${consecutivo}`,
    nombre: `Paquete ${paquetes.length + 1}`,
    items: []
  };

  paquetes.push(paquete);
  paqueteActivoId = paquete.idLocal;

  pintar();
  mostrarPaqueteActivo();
}

// ---------- reglas de la edición ----------

// ¿Se le puede quitar una pieza? Lo nuevo siempre; lo cobrado nunca; lo que ya
// estaba en una orden servida, solo hasta la cantidad que tenía al abrirla
// (deshacer lo que se acaba de sumar).
function puedeRestar(item) {
  if (!item.existente) return true;
  if (item.pagado) return false;
  if (edicion?.servida) return item.cantidad > item.cantidadOriginal;
  return true;
}

function puedeQuitar(item) {
  return !item.existente || (!item.pagado && !edicion?.servida);
}

// Sumar a un renglón cobrado lo dejaría cobrado con más piezas: no se puede.
function puedeSumar(item) {
  return !item.pagado;
}

function puedeDescartarPaquete(paquete) {
  return paquete.items.every(puedeQuitar);
}

// Lo que se agregó o se sumó desde que se abrió la edición.
function hayAgregados() {
  return paquetes.some(p => p.items.some(i => !i.existente || i.cantidad > i.cantidadOriginal));
}

// El cliente se cambió de mesa (solo órdenes para comer aquí).
function mesaCambiada() {
  if (!edicion || edicion.orden.tipo !== "local") return false;
  const nueva = $("mesaSelect").value;
  return Boolean(nueva) && nueva !== (edicion.mesa?.id || "");
}

function hayCambios() {
  if (!edicion) return paquetes.some(p => p.items.length > 0);
  return hayAgregados()
    || mesaCambiada()
    || edicion.eliminados.length > 0
    || edicion.paquetesEliminados.length > 0
    || paquetes.some(p => p.items.some(i => i.existente && i.cantidad !== i.cantidadOriginal));
}

function obtenerPaqueteActivo() {
  return paquetes.find(p => p.idLocal === paqueteActivoId);
}

function hayPaqueteActivo() {
  if (obtenerPaqueteActivo()) return true;
  ui.toast("Primero crea un paquete", "aviso");
  return false;
}

function cambiarPaqueteActivo(idLocal) {
  paqueteActivoId = idLocal;
  pintar();
  mostrarPaqueteActivo();
}

// Lleva la lista de la orden al inicio del paquete activo: con varios
// paquetes, el elegido quedaba abajo y había que buscarlo.
function mostrarPaqueteActivo() {
  const lista = $("carrito");
  const seccion = lista.querySelector(".paquete.activo");
  if (!seccion) return;

  const margen = parseFloat(getComputedStyle(lista).paddingTop) || 0;
  const destino = lista.scrollTop + seccion.getBoundingClientRect().top - lista.getBoundingClientRect().top - margen;
  const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  lista.scrollTo({ top: Math.max(0, destino), behavior: suave ? "smooth" : "auto" });

  // La pestaña del paquete también, si la fila se pasa del ancho.
  const pestanas = $("paquetesTabs");
  const pestana = pestanas.querySelector('[aria-selected="true"]');
  if (pestana) {
    const izquierda = pestana.offsetLeft - pestanas.offsetLeft;
    const fuera = izquierda < pestanas.scrollLeft || izquierda + pestana.offsetWidth > pestanas.scrollLeft + pestanas.clientWidth;
    if (fuera) pestanas.scrollTo({ left: Math.max(0, izquierda - 8), behavior: suave ? "smooth" : "auto" });
  }
}

function pintarPaquetes() {
  const contenedor = $("paquetesTabs");
  contenedor.innerHTML = "";

  paquetes.forEach(paquete => {
    const piezas = paquete.items.reduce((s, i) => s + i.cantidad, 0);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(paquete.idLocal === paqueteActivoId));
    btn.innerHTML = `${ui.esc(paquete.nombre)}${piezas ? ` <span class="chip-cuenta">${piezas}</span>` : ""}`;
    btn.addEventListener("click", () => cambiarPaqueteActivo(paquete.idLocal));
    contenedor.appendChild(btn);
  });
}

$("btnNuevoPaquete").addEventListener("click", crearPaquete);

// Descartar un paquete creado por accidente o cancelado por el cliente. Si tenía
// productos, se confirma. Los que quedan se vuelven a numerar (todavía no se
// ha guardado nada) y siempre queda al menos uno para seguir capturando.
async function descartarPaquete(idLocal) {
  const paquete = paquetes.find(p => p.idLocal === idLocal);
  if (!paquete) return;

  const piezas = paquete.items.reduce((s, i) => s + i.cantidad, 0);

  if (!puedeDescartarPaquete(paquete)) {
    ui.toast(edicion?.servida
      ? "Este paquete ya se sirvió: no se puede descartar"
      : "Este paquete tiene productos cobrados: no se puede descartar", "aviso");
    return;
  }

  if (piezas > 0) {
    const ok = await ui.confirmar(`${paquete.nombre} tiene ${piezas} producto${piezas === 1 ? "" : "s"} (${ui.dinero(paquete.items.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0))}). Se quitará de la orden.`, {
      titulo: `¿Descartar ${paquete.nombre}?`,
      aceptar: "Descartar",
      peligro: true
    });
    if (!ok) return;
  }

  paquetes = paquetes.filter(p => p.idLocal !== idLocal);

  if (edicion) {
    // Lo que ya estaba en la base se borra al guardar. Los nombres de los
    // paquetes guardados no se tocan: la cocina ya los tiene en su comanda.
    paquete.items.filter(i => i.existente).forEach(i => edicion.eliminados.push(i.dbId));
    if (paquete.dbId) edicion.paquetesEliminados.push(paquete.dbId);
  } else {
    paquetes.forEach((p, i) => { p.nombre = `Paquete ${i + 1}`; });
  }

  if (paquetes.length === 0) {
    crearPaquete();
    return;
  }

  if (paqueteActivoId === idLocal) {
    paqueteActivoId = paquetes[paquetes.length - 1].idLocal;
  }

  pintar();
}

// ==========================
// CARRITO POR PAQUETE
// ==========================

let consecutivoItem = 0;
const nuevoIdItem = prefijo => `${prefijo}_${Date.now()}_${++consecutivoItem}`;

function agregarAlPaqueteActivo(producto) {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) return;

  const itemExistente = paquete.items.find(item =>
    item.producto_id === producto.id && !item.esRapido && !item.modificadores && !item.conModificadores && puedeSumar(item));

  if (itemExistente) {
    itemExistente.cantidad += 1;
  } else {
    paquete.items.push({
      id: nuevoIdItem("producto"),
      producto_id: producto.id,
      nombre: producto.nombre,
      cantidad: 1,
      precio_unitario: Number(producto.precio_venta),
      esRapido: false
    });
  }

  pintar();
}

// La misma gordita con lo mismo suma cantidad en lugar de abrir otro renglón.
function agregarGorditaAlCarrito(g) {
  const paquete = obtenerPaqueteActivo();
  if (!paquete) return;

  const existente = paquete.items.find(item => item.claveGordita === g.clave);

  if (existente) {
    existente.cantidad += g.cantidad;
  } else {
    paquete.items.push(itemDeGordita(nuevoIdItem("gordita"), g));
  }

  pintar();
}

function itemDeGordita(id, g) {
  return {
    id,
    producto_id: g.producto_id,
    nombre: g.nombre,
    detalle: g.detalle,
    claveGordita: g.clave,
    modificadores: g.modificadores,
    seleccion: g.seleccion,
    notas: g.notas,
    cantidad: g.cantidad,
    precio_unitario: g.precio_unitario,
    esRapido: false
  };
}

// Editar una gordita ya agregada: el configurador abre con lo que lleva y,
// al guardar, reemplaza el renglón. Si queda igual a otro del mismo paquete,
// se juntan. Cancelar no cambia nada.
function editarGordita(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  const item = paquete?.items.find(i => i.id === itemId);
  if (!item || !item.seleccion) return;

  const producto = catalogo.producto(item.producto_id);
  if (!producto) return;

  const original = item.seleccion.guiso?.[0];

  gorditas.abrir(
    producto,
    gorditas.guisos().find(g => g.id === original) || gorditas.guisos()[0],
    {
      edicion: { seleccion: item.seleccion, notas: item.notas, cantidad: item.cantidad },
      alAgregar: g => {
        const gemelo = paquete.items.find(i => i.id !== item.id && i.claveGordita === g.clave);

        if (gemelo) {
          gemelo.cantidad += g.cantidad;
          paquete.items = paquete.items.filter(i => i.id !== item.id);
        } else {
          Object.assign(item, itemDeGordita(item.id, g));
        }

        pintar();
        ui.toast("Gordita actualizada", "exito", 1600);
      }
    }
  );
}

function cambiarCantidad(paqueteId, itemId, delta) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  const item = paquete?.items.find(i => i.id === itemId);
  if (!item) return;

  if (delta > 0 && !puedeSumar(item)) return;
  if (delta < 0 && !puedeRestar(item)) return;
  if (delta < 0 && item.cantidad + delta <= 0 && !puedeQuitar(item)) return;

  item.cantidad += delta;

  if (item.cantidad <= 0) {
    quitarDelPaquete(paquete, item);
  }

  pintar();
}

function eliminarProducto(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  const item = paquete?.items.find(i => i.id === itemId);
  if (!item || !puedeQuitar(item)) return;

  quitarDelPaquete(paquete, item);
  pintar();
}

function quitarDelPaquete(paquete, item) {
  paquete.items = paquete.items.filter(i => i.id !== item.id);
  if (item.existente) edicion.eliminados.push(item.dbId);
}

async function vaciarCarrito() {
  const hayAlgo = paquetes.some(p => p.items.length > 0);

  if (hayAlgo) {
    const ok = await ui.confirmar("Se quitarán todos los productos y paquetes de esta orden. No se ha guardado nada todavía.", {
      titulo: "¿Vaciar la orden?",
      aceptar: "Vaciar",
      peligro: true
    });
    if (!ok) return;
  }

  paquetes = [];
  paqueteActivoId = null;
  crearPaquete();
}

$("btnVaciar").addEventListener("click", vaciarCarrito);

// Un renglón del carrito. Las acciones se resuelven por delegación (abajo).
function renglonHtml(paquete, item) {
  const total = item.cantidad * item.precio_unitario;
  const ids = `data-paquete="${paquete.idLocal}" data-item="${item.id}"`;
  const sumado = item.existente && item.cantidad > item.cantidadOriginal;

  // En edición se distingue lo nuevo de lo que ya estaba.
  let insignia = "";
  if (item.pagado) insignia = `<span class="insignia insignia-exito">${ui.icono("check", "icono-sm")}Pagado</span>`;
  else if (edicion && !item.existente) insignia = `<span class="insignia insignia-marca">Nuevo</span>`;
  else if (sumado) insignia = `<span class="insignia insignia-marca">+${item.cantidad - item.cantidadOriginal} nuevo${item.cantidad - item.cantidadOriginal === 1 ? "" : "s"}</span>`;

  return `
    <div class="renglon ${item.pagado ? "pagado" : ""}">
      <div>
        <div class="renglon-nombre">${ui.esc(item.nombre)}</div>
        ${insignia}
        ${item.esRapido ? `<span class="insignia insignia-sin-punto">Producto rápido</span>` : ""}
      </div>
      <div class="renglon-importe">
        ${ui.dinero(total)}
        <span class="renglon-unitario">${ui.dinero(item.precio_unitario)} c/u</span>
      </div>
      ${item.detalle ? `<div class="renglon-detalle">${detalleHtml(item)}</div>` : ""}
      <div class="renglon-controles">
        <div class="cantidad" role="group" aria-label="Cantidad de ${ui.esc(item.nombre)}">
          <button type="button" data-accion="menos" ${ids} aria-label="Uno menos" ${puedeRestar(item) ? "" : "disabled"}>${ui.icono("menos", "icono-sm")}</button>
          <span>${item.cantidad}</span>
          <button type="button" data-accion="mas" ${ids} aria-label="Uno más" ${puedeSumar(item) ? "" : "disabled"}>${ui.icono("mas", "icono-sm")}</button>
        </div>
        <span class="separador"></span>
        ${item.seleccion ? `<button type="button" class="btn btn-fantasma btn-sm" data-accion="editar" ${ids}>${ui.icono("editar", "icono-sm")}Editar</button>` : ""}
        ${puedeQuitar(item) ? `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="eliminar" ${ids} aria-label="Eliminar ${ui.esc(item.nombre)}">${ui.icono("borrar", "icono-sm")}</button>` : ""}
      </div>
    </div>`;
}

// La nota se resalta: es lo que la cocina no puede pasar por alto.
function detalleHtml(item) {
  const partes = (item.detalle || "").split(" · ");
  return partes.map(p => p.startsWith("Nota: ")
    ? `<span class="renglon-nota">${ui.icono("nota", "icono-sm")}${ui.esc(p.slice(6))}</span>`
    : ui.esc(p)).join(" · ");
}

// Un paquete que no es el activo se ve plegado: una línea con lo que lleva.
// Así el activo queda completo a la vista; tocarlo lo activa y lo despliega.
function resumenPaqueteHtml(paquete) {
  const piezas = paquete.items.reduce((s, i) => s + i.cantidad, 0);
  const lista = paquete.items.map(i => `${i.cantidad} ${i.nombre}`).join(" · ");
  return `
    <button type="button" class="paquete-resumen" data-accion="activar" data-paquete="${paquete.idLocal}">
      <span class="paquete-resumen-piezas">${piezas} ${piezas === 1 ? "pieza" : "piezas"}</span>
      <span class="paquete-resumen-lista">${ui.esc(lista)}</span>
    </button>`;
}

function pintarCarrito() {
  const contenedor = $("carrito");

  if (paquetes.length === 0) {
    contenedor.innerHTML = ui.vacio("Sin paquetes", "Crea un paquete para empezar.", "paquete");
    return;
  }

  contenedor.innerHTML = paquetes.map(paquete => {
    const activo = paquete.idLocal === paqueteActivoId;
    const totalPaquete = paquete.items.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0);

    return `
      <section class="paquete ${activo ? "activo" : ""}">
        <div class="paquete-cabecera">
          <button type="button" class="paquete-activar" data-accion="activar" data-paquete="${paquete.idLocal}" aria-pressed="${activo}">
            <span class="paquete-titulo">${ui.icono("paquete", "icono-sm")}${ui.esc(paquete.nombre)}
              ${activo ? `<span class="insignia insignia-marca">Activo</span>` : ""}</span>
            <span class="importe">${ui.dinero(totalPaquete)}</span>
          </button>
          ${puedeDescartarPaquete(paquete) ? `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="descartar" data-paquete="${paquete.idLocal}" aria-label="Descartar ${ui.esc(paquete.nombre)}" title="Descartar paquete">${ui.icono("borrar", "icono-sm")}</button>` : ""}
        </div>
        ${paquete.items.length === 0
          ? `<div class="paquete-vacio">Sin productos. ${activo ? "Elige del catálogo." : "Tócalo para activarlo."}</div>`
          : activo
            ? paquete.items.map(item => renglonHtml(paquete, item)).join("")
            : resumenPaqueteHtml(paquete)}
      </section>`;
  }).join("");
}

$("carrito").addEventListener("click", e => {
  const btn = e.target.closest("[data-accion]");
  if (!btn) return;

  const { accion, paquete, item } = btn.dataset;

  if (accion === "activar") cambiarPaqueteActivo(paquete);
  if (accion === "descartar") descartarPaquete(paquete);
  if (accion === "mas") cambiarCantidad(paquete, item, 1);
  if (accion === "menos") cambiarCantidad(paquete, item, -1);
  if (accion === "eliminar") eliminarProducto(paquete, item);
  if (accion === "editar") editarGordita(paquete, item);
});

// ==========================
// PRODUCTO RÁPIDO
// ==========================

$("btnProductoRapido").addEventListener("click", () => {
  if (!hayPaqueteActivo()) return;

  catalogoProductos.productoRapido(({ nombre, precio }) => {
    const paquete = obtenerPaqueteActivo();
    if (!paquete) return false;

    paquete.items.push({
      id: nuevoIdItem("rapido"),
      producto_id: null,
      nombre,
      cantidad: 1,
      precio_unitario: precio,
      esRapido: true
    });

    pintar();
    return true;
  });
});

// ==========================
// TOTALES Y PINTADO
// ==========================

function calcularTotal() {
  return paquetes.reduce((sum, paquete) =>
    sum + paquete.items.reduce((s, item) => s + item.cantidad * item.precio_unitario, 0), 0);
}

function pintar() {
  pintarPaquetes();
  pintarCarrito();

  const total = calcularTotal();
  const articulos = paquetes.reduce((s, p) => s + p.items.reduce((t, i) => t + i.cantidad, 0), 0);

  $("total").innerText = ui.dinero(total);
  $("articulos").innerText = articulos;
  $("alternarResumen").innerText = `${articulos} · ${ui.dinero(total)}`;
}

// Pantallas angostas: un panel a la vez, sin perder lo capturado.
document.querySelector(".pos-alternar").addEventListener("click", e => {
  const btn = e.target.closest("button[data-vista]");
  if (!btn) return;
  $("pos").dataset.vista = btn.dataset.vista;
  document.querySelectorAll(".pos-alternar button").forEach(b => {
    b.setAttribute("aria-pressed", String(b === btn));
  });
});

// ==========================
// GUARDAR ORDEN
// ==========================

function marcarInvalido(id, mensaje) {
  const campo = $(id);
  campo.setAttribute("aria-invalid", "true");
  campo.focus();
  ui.toast(mensaje, "aviso");

  // En pantallas angostas, el campo puede estar en el panel oculto.
  $("pos").dataset.vista = "orden";
}

async function guardarOrden() {
  if (edicion) return guardarCambios();

  const tieneProductos = paquetes.some(paquete => paquete.items.length > 0);

  if (!tieneProductos) {
    ui.toast("Agrega al menos un producto", "aviso");
    return;
  }

  const tipo = tipoPedido;
  const nombreCliente = $("nombreCliente").value.replace(/\s+/g, " ").trim();
  const telefonoCliente = $("telefonoCliente").value.trim();
  const excepciones = $("excepciones").value.trim();
  const notas = $("notas").value.trim();

  if (!nombreCliente) {
    marcarInvalido("nombreCliente", "Ingresa el nombre del cliente");
    return;
  }

  let mesaId = null;
  // Una orden de mesa nace "pendiente"; una para llevar, "en_produccion".
  let estadoPreparacion = "en_produccion";

  if (tipo === "local") {
    mesaId = $("mesaSelect").value;

    if (!mesaId) {
      marcarInvalido("mesaSelect", "Selecciona una mesa");
      return;
    }

    estadoPreparacion = "pendiente";
  }

  const total = calcularTotal();

  const orden = await datos.crearOrden({
    mesa_id: mesaId,
    empleado_id: empleado.id,
    tipo,
    estado: "abierta",
    estado_preparacion: estadoPreparacion,
    referencia: nombreCliente,
    nombre_cliente: nombreCliente,
    telefono_cliente: telefonoCliente || null,
    excepciones: excepciones || null,
    notas: notas || null,
    subtotal: total,
    descuento: 0,
    total
  }, "Error al guardar orden");

  if (!orden) return;

  const completa = await guardarRenglones(orden);

  // La orden ya existe aunque haya fallado algún renglón: no se deja guardar
  // otra vez (sería una orden duplicada). Se manda a revisarla.
  if (!completa) {
    paquetes = [];
    await ui.alerta(
      "La orden se creó, pero no se guardaron todos los productos. Ábrela desde Pedidos para revisarla y completarla; no la vuelvas a capturar.",
      { titulo: "Orden incompleta", tono: "aviso", aceptar: "Ir a Pedidos" }
    );
    window.location.href = "pedidos.html";
    return;
  }

  paquetes = [];
  paqueteActivoId = null;

  // La comanda sale de la orden ya guardada, no de este carrito: se relee de
  // la base y se muestra la vista previa, igual que en una reimpresión.
  await comandas.vistaPrevia(orden.id, {
    titulo: `Orden guardada · #${ui.folio(orden)}`,
    cerrar: "Continuar sin imprimir"
  });

  if (tipo === "local") {
    const mesaSeleccionada = await datos.mesaPorId(mesaId);

    if (mesaSeleccionada) {
      localStorage.setItem("mesa", JSON.stringify(mesaSeleccionada));
      window.location.href = "cuentas.html";
      return;
    }
  }

  window.location.href = "pedidos.html";
}

// Guarda los renglones NUEVOS (no `existente`) de cada paquete; un paquete
// que ya está en la base (`dbId`) se reutiliza. Devuelve true si se guardó todo.
async function guardarRenglones(orden) {
  for (const paquete of paquetes) {
    const nuevos = paquete.items.filter(item => !item.existente);
    if (nuevos.length === 0) continue;

    const paqueteGuardado = paquete.dbId
      ? { id: paquete.dbId }
      : await datos.crearPaquete(orden.id, paquete.nombre, "Hubo un error al guardar un paquete");

    if (!paqueteGuardado) return false;
    paquete.dbId = paqueteGuardado.id;

    const renglon = item => ({
      orden_id: orden.id,
      paquete_id: paqueteGuardado.id,
      producto_id: item.esRapido ? null : item.producto_id,
      nombre_personalizado: item.esRapido ? item.nombre : null,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
      notas: item.notas || null
    });

    const planos = nuevos.filter(item => !item.modificadores);
    const conModificadores = nuevos.filter(item => item.modificadores);

    if (planos.length > 0) {
      const guardados = await datos.agregarItems(
        planos.map(renglon),
        "Hubo un error al guardar productos"
      );

      if (!guardados) return false;
    }

    // Uno por uno: cada gordita necesita el id de su renglón para guardar lo que lleva.
    for (const item of conModificadores) {
      const guardado = await datos.agregarItemConModificadores(
        renglon(item),
        item.modificadores,
        "Hubo un error al guardar una gordita"
      );

      if (!guardado) return false;
    }
  }

  return true;
}

$("btnGuardar").addEventListener("click", e => ui.ocupado(e.currentTarget, guardarOrden));

// Salir con productos sin guardar pide confirmación del navegador.
window.addEventListener("beforeunload", e => {
  if (hayCambios()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

// ==========================
// EDITAR UNA ORDEN ABIERTA
// ==========================

const VOLVER = { pedidos: "pedidos.html", cuentas: "cuentas.html", historial: "historial.html", pos: "pos.html" };

async function iniciarEdicion(ordenId) {
  const [orden, guardados] = await Promise.all([
    datos.ordenPorId(ordenId, "No se pudo abrir la orden para editarla"),
    datos.paquetesDeOrden(ordenId)
  ]);

  if (!orden || !guardados) {
    $("carrito").innerHTML = ui.vacio("No se pudo abrir la orden", "Regresa a Pedidos e inténtalo de nuevo.", "alerta");
    return;
  }

  if (orden.estado !== "abierta") {
    await ui.alerta("Esta orden ya está cobrada o cancelada: no se puede editar.", { titulo: "Orden cerrada", tono: "aviso" });
    window.location.href = "historial.html";
    return;
  }

  const mesa = orden.tipo === "local" && orden.mesa_id ? await datos.mesaPorId(orden.mesa_id) : null;
  const volver = new URLSearchParams(window.location.search).get("volver");

  edicion = {
    orden,
    mesa,
    servida: SERVIDA.includes(orden.estado_preparacion),
    original: new Map(),
    eliminados: [],
    paquetesEliminados: [],
    volver: VOLVER[volver] || (mesa ? "cuentas.html" : "pedidos.html")
  };

  // Lo guardado, con el mismo formato que lo capturado aquí.
  paquetes = guardados.map(p => ({
    idLocal: `db_${p.id}`,
    dbId: p.id,
    nombre: p.nombre,
    items: (p.orden_items || []).map(item => {
      const r = modeloOrden.renglon(item);
      edicion.original.set(item.id, Number(item.cantidad));
      return {
        id: `item_${item.id}`,
        dbId: item.id,
        existente: true,
        cantidadOriginal: Number(item.cantidad),
        pagado: Boolean(item.pagado),
        producto_id: item.producto_id,
        nombre: r.nombre,
        detalle: [modeloOrden.detalle(r), r.nota ? `Nota: ${r.nota}` : ""].filter(Boolean).join(" · "),
        conModificadores: (item.orden_item_modificadores || []).length > 0,
        notas: item.notas || null,
        cantidad: Number(item.cantidad),
        precio_unitario: Number(item.precio_unitario),
        esRapido: !item.producto_id
      };
    })
  }));

  consecutivo = paquetes.length;

  // Lo nuevo va al último paquete (lo más común: "agrégale dos refrescos");
  // para separarlo, «+ Paquete».
  if (paquetes.length === 0) crearPaquete();
  paqueteActivoId = paquetes[paquetes.length - 1].idLocal;

  // Cabecera y datos del cliente.
  document.querySelector(".topbar-titulo h1").innerText = `Editar orden #${ui.folio(orden)}`;
  document.querySelector(".topbar-titulo p").innerText = edicion.servida
    ? "Ya se sirvió: solo se pueden agregar productos"
    : "Agrega o ajusta productos; se guardan al confirmar";
  document.title = `Editar orden #${ui.folio(orden)} | Gorditas Cuquis`;

  $("nombreCliente").value = orden.nombre_cliente || orden.referencia || "";
  $("telefonoCliente").value = orden.telefono_cliente || "";
  $("excepciones").value = orden.excepciones || "";
  $("notas").value = orden.notas || "";
  actualizarIndicadorExtra();

  // El tipo no se cambia al editar; la mesa sí, si el cliente se cambió de lugar.
  await cargarMesas();
  if (mesa) $("mesaSelect").value = mesa.id;
  cambiarTipoPedido(orden.tipo === "local" ? "local" : "para_llevar");
  $("tipoPedido").querySelectorAll("button").forEach(b => { b.disabled = true; });

  $("btnVaciar").classList.add("oculto");
  $("btnGuardar").querySelector("span:last-child").innerText = "Guardar cambios";
  $("btnCancelarEdicion").classList.remove("oculto");

  pintar();
  mostrarPaqueteActivo();
}

$("btnCancelarEdicion").addEventListener("click", async () => {
  if (hayCambios()) {
    const ok = await ui.confirmar("Los cambios que no guardaste se pierden.", {
      titulo: "¿Salir sin guardar?",
      aceptar: "Salir sin guardar",
      peligro: true
    });
    if (!ok) return;
    edicion.eliminados = [];
    edicion.paquetesEliminados = [];
    paquetes = [];
  }
  salirDeEdicion();
});

// Cuentas y Cobro leen su contexto de localStorage: se deja listo antes de salir.
function salirDeEdicion() {
  const { volver, orden, mesa } = edicion;
  if (mesa) localStorage.setItem("mesa", JSON.stringify(mesa));
  if (volver === "pos.html") localStorage.setItem("ordenActual", JSON.stringify({ id: orden.id }));
  window.location.href = volver;
}

// Escribe solo la diferencia con lo que había. No es una sola transacción
// (como el alta): si algo falla a la mitad se avisa y se manda a revisar la
// orden, que nunca queda duplicada.
async function guardarCambios() {
  const nombreCliente = $("nombreCliente").value.replace(/\s+/g, " ").trim();

  if (!nombreCliente) {
    marcarInvalido("nombreCliente", "Ingresa el nombre del cliente");
    return;
  }

  if (!paquetes.some(p => p.items.length > 0)) {
    ui.toast("La orden no puede quedar sin productos", "aviso");
    return;
  }

  const { orden } = edicion;

  if (orden.tipo === "local" && !$("mesaSelect").value) {
    marcarInvalido("mesaSelect", "Selecciona una mesa");
    return;
  }

  // Cambio de mesa: si la nueva ya tiene otra cuenta abierta, esta orden queda
  // como una cuenta más de esa mesa (no se juntan). Se avisa antes de guardar.
  const nuevaMesa = mesaCambiada() ? await datos.mesaPorId($("mesaSelect").value) : null;
  if (mesaCambiada() && !nuevaMesa) return;

  if (nuevaMesa) {
    const otras = (await datos.cuentasAbiertasDeMesa(nuevaMesa.id) || []).filter(c => c.id !== orden.id);
    if (otras.length > 0) {
      const ok = await ui.confirmar(`La Mesa ${nuevaMesa.numero} ya tiene ${otras.length === 1 ? "una cuenta abierta" : `${otras.length} cuentas abiertas`}. Esta orden quedará como otra cuenta de esa mesa; no se juntan.`, {
        titulo: `¿Pasar la orden a la Mesa ${nuevaMesa.numero}?`,
        aceptar: "Cambiar de mesa"
      });
      if (!ok) return;
    }
  }

  const agregados = hayAgregados();
  let completo = true;

  // 1. Lo que se quitó y lo que cambió de cantidad.
  for (const dbId of edicion.eliminados) {
    completo = await datos.eliminarItem(dbId) && completo;
  }

  for (const paquete of paquetes) {
    for (const item of paquete.items) {
      if (item.existente && item.cantidad !== item.cantidadOriginal) {
        completo = await datos.cambiarCantidadItem(item.dbId, item.cantidad, "Error al cambiar una cantidad") && completo;
      }
    }
  }

  for (const paqueteId of edicion.paquetesEliminados) {
    completo = await datos.eliminarPaquete(paqueteId) && completo;
  }

  // 2. Lo nuevo.
  completo = await guardarRenglones(orden) && completo;

  // 3. Datos de la orden y total. Si se agregó algo a una orden ya servida,
  //    vuelve a "por preparar": la cocina tiene trabajo otra vez.
  const total = calcularTotal();
  const campos = {
    referencia: nombreCliente,
    nombre_cliente: nombreCliente,
    telefono_cliente: $("telefonoCliente").value.trim() || null,
    excepciones: $("excepciones").value.trim() || null,
    notas: $("notas").value.trim() || null,
    subtotal: total,
    total
  };
  if (nuevaMesa) campos.mesa_id = nuevaMesa.id;
  if (agregados && edicion.servida) {
    campos.estado_preparacion = orden.tipo === "local" ? "pendiente" : "en_produccion";
  }
  const ordenActualizada = await datos.actualizarOrden(orden.id, campos);
  completo = ordenActualizada && completo;

  // La comanda de lo agregado y el regreso a Cuentas ya van con la mesa nueva.
  if (ordenActualizada && nuevaMesa) edicion.mesa = nuevaMesa;

  // Si se quitó lo único que faltaba por cobrar, lo que queda ya está pagado.
  const restantes = paquetes.flatMap(p => p.items);
  const yaPagada = restantes.length > 0 && restantes.every(i => i.pagado);

  // Ya no hay nada sin guardar: que el navegador no pregunte al salir.
  paquetes = [];
  edicion.eliminados = [];
  edicion.paquetesEliminados = [];

  if (!completo) {
    await ui.alerta("Algunos cambios no se guardaron. Revisa la orden antes de cobrarla o de volver a editarla.", {
      titulo: "Cambios incompletos", tono: "aviso", aceptar: "Revisar"
    });
    salirDeEdicion();
    return;
  }

  if (agregados) {
    await imprimirAgregado(orden);
  } else if (yaPagada && (await datos.cerrarOrdenPagada(orden.id))?.cerrada) {
    // Ya no hay nada que cobrar: la cuenta se cierra y no tiene caso volver al cobro.
    await ui.alerta("Todo lo que queda ya estaba pagado, así que la cuenta se cerró. El ticket se puede imprimir desde Historial.", {
      titulo: "Cuenta cerrada", tono: "exito", aceptar: "Continuar"
    });
    if (edicion.volver === "pos.html") edicion.volver = edicion.mesa ? "cuentas.html" : "pedidos.html";
  } else {
    ui.toast(nuevaMesa ? `Cambios guardados · ahora en la Mesa ${nuevaMesa.numero}` : "Cambios guardados", "exito");
  }

  salirDeEdicion();
}

// La comanda de una edición lleva SOLO lo agregado: los renglones nuevos y lo
// que se sumó a los que ya estaban. Sale de la orden ya guardada, comparada
// con lo que había al abrirla.
async function imprimirAgregado(orden) {
  const guardados = await datos.paquetesDeOrden(orden.id);
  if (!guardados) return;

  const soloAgregado = guardados.map(p => ({
    nombre: p.nombre,
    orden_items: (p.orden_items || [])
      .map(item => {
        const antes = edicion.original.get(item.id) || 0;
        return { ...item, cantidad: Number(item.cantidad) - antes };
      })
      .filter(item => item.cantidad > 0)
  }));

  const modelo = modeloOrden.paraCocina(orden, soloAgregado, edicion.mesa);
  if (modelo.paquetes.length === 0) return;

  await comandas.vistaPreviaAgregado(modelo, {
    titulo: `Cambios guardados · #${ui.folio(orden)}`,
    cerrar: "Continuar sin imprimir"
  });
}

// ==========================
// INICIO
// ==========================

const ordenAEditar = new URLSearchParams(window.location.search).get("editar");

if (ordenAEditar) {
  iniciarEdicion(ordenAEditar);
} else {
  crearPaquete();
  cargarMesas();
}

catalogo.cargar();
