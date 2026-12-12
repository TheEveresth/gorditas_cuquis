// Cobro de una cuenta abierta: agregar productos, ajustar cantidades y cobrar
// renglones sueltos (cobro parcial) o todos. A diferencia de tomar-orden, aquí
// cada cambio se guarda en la base al momento; la pantalla siempre se repinta
// desde lo que devuelve la base (cargarPaquetes).

// ==========================
// ESTADO
// ==========================

let orden = null;
let paquetes = [];
let paqueteActivoId = null;
let metodoPago = "efectivo";   // "efectivo" | "tarjeta" | "dividido"
let cajaCerrada = false;       // plan 016: sin caja abierta no se cobra
let reiniciarSeleccion = false;

const mesa = JSON.parse(localStorage.getItem("mesa") || "null");
const ordenActual = JSON.parse(localStorage.getItem("ordenActual") || "null");

const $ = id => document.getElementById(id);

if (!ordenActual || !ordenActual.id) {
  alert("No hay una orden activa");
  window.location.href = "dashboard.html";
}

// ==========================
// DATOS DE LA ORDEN
// ==========================

async function cargarOrden() {
  const data = await datos.ordenPorId(ordenActual.id);

  if (!data) return;

  orden = data;
  mostrarDatosCliente();
}

function mostrarDatosCliente() {
  const nombre = orden.nombre_cliente || orden.referencia || "Sin nombre";
  const origen = modeloOrden.origen(orden, mesa);
  const est = modeloOrden.estado(orden.estado_preparacion, orden.tipo);

  $("tituloCuenta").innerText = orden.tipo === "para_llevar" ? `Para llevar · ${nombre}` : `${origen} · ${nombre}`;
  $("subtituloCuenta").innerText = `Orden #${ui.folio(orden)} · abierta a las ${ui.hora(orden.created_at)}`;

  $("cuentaEncabezado").innerHTML = `
    <span class="insignia insignia-marca">${ui.icono(orden.tipo === "local" ? "mesa" : "bolsa", "icono-sm")}${ui.esc(origen)}</span>
    <span class="insignia ${est.tono ? `insignia-${est.tono}` : ""}">${ui.esc(est.texto)}</span>
    ${comandas.estado(orden.id) ? `<span class="insignia insignia-info">${ui.icono("imprimir", "icono-sm")}Comanda impresa</span>` : ""}`;

  const filas = [
    ["Cliente", orden.nombre_cliente],
    ["Teléfono", orden.telefono_cliente],
    ["Excepciones", orden.excepciones],
    ["Notas", orden.notas]
  ].filter(([, valor]) => valor);

  $("cuentaDatos").innerHTML = filas
    .map(([etiqueta, valor]) => `<div><dt>${etiqueta}</dt><dd>${ui.esc(valor)}</dd></div>`)
    .join("");
}

// ==========================
// CATÁLOGO
// ==========================

const catalogo = catalogoProductos.montar($("catalogo"), {
  alProducto: agregarProductoAOrden,
  alGordita: agregarGorditaACuenta,
  puedeAgregar: hayPaqueteActivo
});

// ==========================
// PAQUETES
// ==========================

async function cargarPaquetes() {
  const data = await datos.paquetesDeOrden(ordenActual.id);

  if (!data) return;

  // Al agregar o quitar productos se conserva lo que el cajero tenía marcado
  // para cobrar; después de un cobro, todo lo pendiente vuelve a quedar
  // marcado, como antes.
  const seleccionPrevia = new Map();
  if (!reiniciarSeleccion) {
    paquetes.forEach(p => p.items.forEach(i => seleccionPrevia.set(i.item_id, i.seleccionado)));
  }
  reiniciarSeleccion = false;

  paquetes = data.map(paquete => ({
    id: paquete.id,
    nombre: paquete.nombre,
    items: (paquete.orden_items || []).map(item => {
      const pagado = item.pagado || false;
      const modificadores = ordenarModificadores(item.orden_item_modificadores);

      return {
        item_id: item.id,
        producto_id: item.producto_id,
        nombre: item.nombre_personalizado || item.productos?.nombre || "Producto",
        esRapido: !item.producto_id,
        cantidad: Number(item.cantidad),
        precio_unitario: Number(item.precio_unitario),
        total: Number(item.cantidad) * Number(item.precio_unitario),
        pagado,
        seleccionado: !pagado && (seleccionPrevia.has(item.id) ? seleccionPrevia.get(item.id) : true),
        notas: item.notas || null,
        modificadores,
        vista: modeloOrden.renglon(item)
      };
    })
  }));

  if (paquetes.length === 0) {
    await crearPaquete();
    await actualizarTotalOrden();
    return;
  }

  if (!paquetes.some(p => p.id === paqueteActivoId)) {
    paqueteActivoId = paquetes[0].id;
  }

  pintar();
  await actualizarTotalOrden();
}

// Lo que lleva un renglón (la gordita), en orden: tortilla, guisos, extras y
// al final la Combinada, que no tiene modificador en el catálogo.
function ordenarModificadores(lista) {
  const pesos = { tortilla: 1, guiso: 2, extra: 3 };
  const peso = m => pesos[m.modificadores?.grupo] || 4;

  return [...(lista || [])].sort((a, b) => peso(a) - peso(b));
}

async function crearPaquete() {
  // Después de descartar uno, "cuántos hay + 1" repetiría un nombre: se toma
  // el número más alto que ya existe.
  const numero = paquetes.reduce((max, p) => {
    const n = Number(/^Paquete (\d+)$/.exec(p.nombre)?.[1] || 0);
    return Math.max(max, n);
  }, paquetes.length) + 1;

  const data = await datos.crearPaquete(ordenActual.id, `Paquete ${numero}`);

  if (!data) return;

  paquetes.push({ id: data.id, nombre: data.nombre, items: [] });
  paqueteActivoId = data.id;

  pintar();
}

function obtenerPaqueteActivo() {
  return paquetes.find(paquete => paquete.id === paqueteActivoId);
}

function hayPaqueteActivo() {
  if (obtenerPaqueteActivo()) return true;
  ui.toast("Primero crea o selecciona un paquete", "aviso");
  return false;
}

function cambiarPaqueteActivo(paqueteId) {
  paqueteActivoId = paqueteId;
  pintar();
}

function pintarPaquetes() {
  const contenedor = $("paquetesTabs");
  contenedor.innerHTML = "";

  paquetes.forEach(paquete => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(paquete.id === paqueteActivoId));
    btn.innerText = paquete.nombre;
    btn.addEventListener("click", () => cambiarPaqueteActivo(paquete.id));
    contenedor.appendChild(btn);
  });
}

$("btnNuevoPaquete").addEventListener("click", e => ui.ocupado(e.currentTarget, crearPaquete));

// ==========================
// AGREGAR PRODUCTOS A LA CUENTA
// ==========================

async function agregarProductoAOrden(producto) {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) return;

  // Un renglón con modificadores (una gordita armada) no se suma desde aquí.
  const itemExistente = paquete.items.find(item =>
    item.producto_id === producto.id && !item.pagado && item.modificadores.length === 0
  );

  if (itemExistente) {
    const sumado = await datos.cambiarCantidadItem(itemExistente.item_id, itemExistente.cantidad + 1);
    if (!sumado) return;
  } else {
    const agregado = await datos.agregarItem({
      orden_id: ordenActual.id,
      paquete_id: paquete.id,
      producto_id: producto.id,
      nombre_personalizado: null,
      cantidad: 1,
      precio_unitario: Number(producto.precio_venta),
      pagado: false
    });

    if (!agregado) return;
  }

  await cargarPaquetes();
}

// En el cobro la gordita va directo a la cuenta, como cualquier producto: entra
// como renglón nuevo con la cantidad elegida en el configurador.
async function agregarGorditaACuenta(g) {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) return;

  await datos.agregarItemConModificadores({
    orden_id: ordenActual.id,
    paquete_id: paquete.id,
    producto_id: g.producto_id,
    nombre_personalizado: null,
    cantidad: g.cantidad,
    precio_unitario: g.precio_unitario,
    notas: g.notas,
    pagado: false
  }, g.modificadores);

  // Se recarga aunque haya fallado: si falló solo el detalle, el renglón ya está.
  await cargarPaquetes();
}

$("btnProductoRapido").addEventListener("click", () => {
  if (!hayPaqueteActivo()) return;

  catalogoProductos.productoRapido(async ({ nombre, precio }) => {
    const paquete = obtenerPaqueteActivo();
    if (!paquete) return false;

    const agregado = await datos.agregarItem({
      orden_id: ordenActual.id,
      paquete_id: paquete.id,
      producto_id: null,
      nombre_personalizado: nombre,
      cantidad: 1,
      precio_unitario: precio,
      pagado: false
    }, "Error al agregar producto rápido");

    if (!agregado) return false;

    await cargarPaquetes();
    return true;
  });
});

// ==========================
// PINTAR LA CUENTA
// ==========================

// "Harina +$1 · Rajas · Frijoles Rojos · Combinada +$2" y la nota resaltada.
function detalleHtml(item) {
  const partes = item.modificadores.map(m => {
    const delta = Number(m.precio_delta);
    return ui.esc(delta !== 0 ? `${m.nombre} +$${delta.toFixed(0)}` : m.nombre);
  });

  if (item.notas) {
    partes.push(`<span class="renglon-nota">${ui.icono("nota", "icono-sm")}${ui.esc(item.notas)}</span>`);
  }

  return partes.join(" · ");
}

// Regla del negocio (plan 015): en una orden ya servida o lista no se resta
// ni se quita nada; solo se puede agregar.
function ordenServida() {
  return ["servido", "listo"].includes(orden?.estado_preparacion);
}

// Un paquete se descarta solo si nada está pagado y la orden no se ha servido
// (misma regla que quitar un producto).
function puedeDescartarPaquete(paquete) {
  return !ordenServida() && paquete.items.every(item => !item.pagado);
}

function renglonHtml(paquete, item) {
  const ids = `data-paquete="${paquete.id}" data-item="${item.item_id}"`;
  const servida = ordenServida();
  const bloqueado = item.pagado ? "disabled" : "";

  return `
    <div class="renglon renglon-cobro ${item.pagado ? "pagado" : ""}">
      <input type="checkbox" class="casilla" data-accion="seleccionar" ${ids}
        ${item.seleccionado ? "checked" : ""} ${bloqueado}
        aria-label="Cobrar ${ui.esc(item.nombre)}">
      <div>
        <div class="renglon-nombre">${item.cantidad} × ${ui.esc(item.vista.nombre)}</div>
        ${item.pagado ? `<span class="insignia insignia-exito">${ui.icono("check", "icono-sm")}Pagado</span>` : ""}
        ${item.esRapido ? `<span class="insignia insignia-sin-punto">Producto rápido</span>` : ""}
      </div>
      <div class="renglon-importe">
        ${ui.dinero(item.total)}
        <span class="renglon-unitario">${ui.dinero(item.precio_unitario)} c/u</span>
      </div>
      ${item.modificadores.length > 0 || item.notas ? `<div class="renglon-detalle">${detalleHtml(item)}</div>` : ""}
      ${item.pagado ? "" : `
      <div class="renglon-controles">
        <div class="cantidad" role="group" aria-label="Cantidad de ${ui.esc(item.nombre)}">
          <button type="button" data-accion="menos" ${ids} aria-label="Uno menos" ${servida ? "disabled" : ""}>${ui.icono("menos", "icono-sm")}</button>
          <span>${item.cantidad}</span>
          <button type="button" data-accion="mas" ${ids} aria-label="Uno más">${ui.icono("mas", "icono-sm")}</button>
        </div>
        <span class="separador"></span>
        ${servida ? "" : `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="eliminar" ${ids} aria-label="Eliminar ${ui.esc(item.nombre)}">${ui.icono("borrar", "icono-sm")}</button>`}
      </div>`}
    </div>`;
}

function pintarCarrito() {
  const contenedor = $("carrito");

  if (paquetes.length === 0) {
    contenedor.innerHTML = ui.vacio("Sin paquetes", "Esta cuenta no tiene paquetes.", "paquete");
    return;
  }

  contenedor.innerHTML = paquetes.map(paquete => {
    const activo = paquete.id === paqueteActivoId;
    const totalPaquete = paquete.items.reduce((sum, item) => sum + Number(item.total || 0), 0);

    return `
      <section class="paquete ${activo ? "activo" : ""}">
        <div class="paquete-cabecera">
          <button type="button" class="paquete-activar" data-accion="activar" data-paquete="${paquete.id}" aria-pressed="${activo}">
            <span class="paquete-titulo">${ui.icono("paquete", "icono-sm")}${ui.esc(paquete.nombre)}
              ${activo ? `<span class="insignia insignia-marca">Activo</span>` : ""}</span>
            <span class="importe">${ui.dinero(totalPaquete)}</span>
          </button>
          ${puedeDescartarPaquete(paquete) ? `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="descartar" data-paquete="${paquete.id}" aria-label="Descartar ${ui.esc(paquete.nombre)}" title="Descartar paquete">${ui.icono("borrar", "icono-sm")}</button>` : ""}
        </div>
        ${paquete.items.length === 0
          ? `<div class="paquete-vacio">Sin productos.</div>`
          : paquete.items.map(item => renglonHtml(paquete, item)).join("")}
      </section>`;
  }).join("");
}

function pintar() {
  pintarPaquetes();
  pintarCarrito();
  calcularTotales();
}

// Las acciones de los renglones se resuelven por delegación. Mientras una
// corre, la lista no acepta otra: evita sumar dos veces por doble toque.
let accionEnCurso = false;

$("carrito").addEventListener("click", async e => {
  const btn = e.target.closest("[data-accion]");
  if (!btn || btn.dataset.accion === "seleccionar") return;

  const { accion, paquete, item } = btn.dataset;

  if (accion === "activar") {
    cambiarPaqueteActivo(paquete);
    return;
  }

  if (accionEnCurso) return;
  accionEnCurso = true;

  try {
    if (accion === "mas") await sumarProducto(paquete, item);
    if (accion === "menos") await restarProducto(paquete, item);
    if (accion === "eliminar") await eliminarProducto(paquete, item);
    if (accion === "descartar") await descartarPaquete(paquete);
  } finally {
    accionEnCurso = false;
  }
});

$("carrito").addEventListener("change", e => {
  const casilla = e.target.closest('[data-accion="seleccionar"]');
  if (casilla) toggleSeleccion(casilla.dataset.paquete, casilla.dataset.item);
});

// ==========================
// SUMAR / RESTAR / ELIMINAR
// ==========================

function buscarItem(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.id === paqueteId);
  if (!paquete) return null;

  return paquete.items.find(item => item.item_id === itemId);
}

async function sumarProducto(paqueteId, itemId) {
  const item = buscarItem(paqueteId, itemId);

  if (!item || item.pagado) return;

  const sumado = await datos.cambiarCantidadItem(item.item_id, item.cantidad + 1, "Error al sumar producto");

  if (!sumado) return;

  await cargarPaquetes();
}

async function restarProducto(paqueteId, itemId) {
  const item = buscarItem(paqueteId, itemId);

  if (!item || item.pagado || ordenServida()) return;

  if (item.cantidad <= 1) {
    await eliminarProducto(paqueteId, itemId);
    return;
  }

  const restado = await datos.cambiarCantidadItem(item.item_id, item.cantidad - 1, "Error al restar producto");

  if (!restado) return;

  await cargarPaquetes();
}

async function eliminarProducto(paqueteId, itemId) {
  const item = buscarItem(paqueteId, itemId);

  if (!item || item.pagado || ordenServida()) return;

  const confirmar = await ui.confirmar(`${item.cantidad} × ${item.nombre} (${ui.dinero(item.total)}) se quitará de la cuenta.`, {
    titulo: "¿Eliminar este producto?",
    aceptar: "Eliminar",
    peligro: true
  });
  if (!confirmar) return;

  const eliminado = await datos.eliminarItem(item.item_id);

  if (!eliminado) return;

  await cargarPaquetes();
  await cerrarSiYaPagada();
}

// Descartar un paquete creado por accidente o cancelado por el cliente. Si era
// el último, cargarPaquetes crea uno vacío para que la cuenta siga.
async function descartarPaquete(paqueteId) {
  const paquete = paquetes.find(p => p.id === paqueteId);

  if (!paquete || !puedeDescartarPaquete(paquete)) return;

  const piezas = paquete.items.reduce((s, i) => s + i.cantidad, 0);

  if (piezas > 0) {
    const total = paquete.items.reduce((s, i) => s + i.total, 0);
    const ok = await ui.confirmar(`${paquete.nombre} tiene ${piezas} producto${piezas === 1 ? "" : "s"} (${ui.dinero(total)}). Se quitará de la cuenta.`, {
      titulo: `¿Descartar ${paquete.nombre}?`,
      aceptar: "Descartar",
      peligro: true
    });
    if (!ok) return;
  }

  const descartado = await datos.descartarPaquete(paquete.id);

  // Aunque falle se recarga: puede haberse borrado una parte de los renglones.
  await cargarPaquetes();

  if (!descartado) return;

  ui.toast(`${paquete.nombre} se descartó`, "exito");
  await cerrarSiYaPagada();
}

// Si todo lo que queda en la cuenta ya está pagado (se descartó o se quitó lo
// que faltaba después de un cobro parcial), no hay nada más que cobrar: la base
// la cierra y sale el ticket, como al terminar de cobrar.
function cuentaYaPagada() {
  const todos = paquetes.flatMap(p => p.items);
  return todos.length > 0 && todos.every(item => item.pagado);
}

async function cerrarSiYaPagada() {
  if (!cuentaYaPagada()) return false;

  const resultado = await datos.cerrarOrdenPagada(ordenActual.id);

  if (!resultado?.cerrada) return false;

  localStorage.removeItem("ordenActual");

  const mensaje = "Todo lo que queda en la cuenta ya estaba pagado.";
  const ticket = await tickets.vistaPrevia(ordenActual.id, {
    titulo: "Cuenta cerrada",
    mensaje,
    cerrar: "Continuar sin ticket",
    atendio: empleado.nombre
  });

  if (ticket === "error") {
    await ui.alerta(mensaje, { titulo: "Cuenta cerrada", tono: "exito", aceptar: "Continuar" });
  }

  window.location.href = mesa ? "cuentas.html" : "pedidos.html";
  return true;
}

// ==========================
// SELECCIÓN PARA COBRO PARCIAL
// ==========================

function toggleSeleccion(paqueteId, itemId) {
  const item = buscarItem(paqueteId, itemId);

  if (!item || item.pagado) return;

  item.seleccionado = !item.seleccionado;
  calcularTotales();
}

function seleccionarTodoPendiente() {
  paquetes.forEach(paquete => paquete.items.forEach(item => {
    if (!item.pagado) item.seleccionado = true;
  }));
  pintar();
}

function desmarcarTodo() {
  paquetes.forEach(paquete => paquete.items.forEach(item => {
    item.seleccionado = false;
  }));
  pintar();
}

$("btnSeleccionarTodo").addEventListener("click", seleccionarTodoPendiente);
$("btnCancelarSeleccion").addEventListener("click", desmarcarTodo);

// ==========================
// TOTALES
// ==========================

function itemsSeleccionados() {
  return paquetes.flatMap(p => p.items.filter(item => item.seleccionado && !item.pagado));
}

// `totalCuenta` es la cuenta completa y es lo que se guarda en la orden.
// En pantalla se muestra lo que falta por cobrar (deuda 012): en un cobro
// parcial, el total completo se leía como si se debiera todo.
function calcularTotales() {
  const todos = paquetes.flatMap(p => p.items);

  const totalCuenta = todos.reduce((s, item) => s + Number(item.total || 0), 0);
  const porCobrar = todos.filter(i => !i.pagado).reduce((s, item) => s + Number(item.total || 0), 0);
  const totalSeleccionado = itemsSeleccionados().reduce((s, item) => s + Number(item.total || 0), 0);

  $("total").innerText = ui.dinero(porCobrar);
  $("totalSeleccionado").innerText = ui.dinero(totalSeleccionado);
  $("alternarResumen").innerText = ui.dinero(porCobrar);
  $("textoCobrar").innerText = totalSeleccionado > 0 ? `Cobrar ${ui.dinero(totalSeleccionado)}` : "Cobrar seleccionado";
  $("btnCobrar").disabled = totalSeleccionado <= 0 || cajaCerrada;

  calcularCambio();

  return { totalCuenta, totalSeleccionado };
}

async function actualizarTotalOrden() {
  const { totalCuenta } = calcularTotales();

  await datos.actualizarTotalesOrden(ordenActual.id, totalCuenta, totalCuenta);
}

const centavos = n => Math.round(Number(n || 0) * 100) / 100;

function totalSeleccionadoActual() {
  return centavos(itemsSeleccionados().reduce((s, item) => s + Number(item.total || 0), 0));
}

// Cuánto va en efectivo: todo, nada o lo que se anotó al dividir.
function parteEfectivo(total) {
  if (metodoPago === "efectivo") return total;
  if (metodoPago === "tarjeta") return 0;
  return centavos($("montoEfectivo").value);
}

// Lo recibido y el cambio aplican solo a la parte en efectivo. Se guardan con
// el pago (plan 016); lo que se ve aquí es solo para el cajero.
function calcularCambio() {
  const total = totalSeleccionadoActual();
  const efectivo = parteEfectivo(total);
  const recibido = Number($("recibido").value) || 0;
  const cambio = recibido - efectivo;

  $("cambio").innerText = ui.dinero(cambio >= 0 ? cambio : 0);
  $("montoTarjeta").innerText = ui.dinero(Math.max(0, total - efectivo));
}

$("recibido").addEventListener("input", calcularCambio);
$("montoEfectivo").addEventListener("input", () => {
  $("montoEfectivo").removeAttribute("aria-invalid");
  calcularCambio();
});

function cambiarMetodo(metodo) {
  metodoPago = metodo;

  $("metodoPago").querySelectorAll("button").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.metodo === metodo));
  });

  // Recibido y cambio aplican a lo que se paga en efectivo.
  const conEfectivo = metodo !== "tarjeta";
  const dividido = metodo === "dividido";
  $("grupoRecibido").classList.toggle("oculto", !conEfectivo);
  $("grupoCambio").classList.toggle("oculto", !conEfectivo);
  $("grupoEfectivo").classList.toggle("oculto", !dividido);
  $("grupoTarjeta").classList.toggle("oculto", !dividido);

  if (dividido) {
    $("montoEfectivo").value = "";
    $("montoEfectivo").focus();
  }
  calcularCambio();
}

$("metodoPago").addEventListener("click", e => {
  const btn = e.target.closest("button[data-metodo]");
  if (btn) cambiarMetodo(btn.dataset.metodo);
});

// ==========================
// COBRAR
// ==========================

async function guardarVenta() {
  const seleccionados = itemsSeleccionados();

  if (seleccionados.length === 0) {
    ui.toast("Selecciona al menos un producto para cobrar", "aviso");
    return;
  }

  if (cajaCerrada) {
    abrirCajaDesdeCobro();
    return;
  }

  const metodo = metodoPago;
  const total = totalSeleccionadoActual();
  const efectivo = parteEfectivo(total);
  const tarjeta = centavos(total - efectivo);
  const recibido = Number($("recibido").value) || 0;

  if (metodo === "dividido" && (efectivo <= 0 || efectivo >= total)) {
    $("montoEfectivo").setAttribute("aria-invalid", "true");
    $("montoEfectivo").focus();
    ui.toast(`Anota cuánto va en efectivo: más de $0.00 y menos de ${ui.dinero(total)}`, "aviso");
    return;
  }

  if (efectivo > 0 && recibido < efectivo) {
    $("recibido").setAttribute("aria-invalid", "true");
    $("recibido").focus();
    ui.toast("El dinero recibido es insuficiente", "aviso");
    return;
  }

  $("recibido").removeAttribute("aria-invalid");
  $("montoEfectivo").removeAttribute("aria-invalid");

  // Cómo se reparte el pago. El total lo calcula la base a partir de los
  // renglones y rechaza el cobro si los pagos no suman exactamente eso.
  const pagos = [];
  if (efectivo > 0) pagos.push({ metodo: "efectivo", monto: efectivo, recibido });
  if (tarjeta > 0) pagos.push({ metodo: "tarjeta", monto: tarjeta });

  const resultado = await datos.cobrarItemsPagos(
    ordenActual.id,
    seleccionados.map(item => item.item_id),
    pagos,
    empleado.id
  );

  // Si la caja se cerró mientras tanto (otro equipo hizo el corte), se avisa.
  if (!resultado || resultado.error !== undefined) {
    if (/caja/i.test(resultado?.error || "")) await revisarCaja();
    return;
  }

  reiniciarSeleccion = true;
  await cargarPaquetes();

  const cambio = efectivo > 0 ? Number(resultado.cambio ?? (recibido - efectivo)) : 0;
  const cobrado = Number(resultado.total_cobrado ?? total);
  const reparto = metodo === "dividido" ? ` (${ui.dinero(efectivo)} en efectivo y ${ui.dinero(tarjeta)} con tarjeta)` : "";

  if (resultado.cerrada) {
    localStorage.removeItem("ordenActual");

    const mensaje = `Se cobraron ${ui.dinero(cobrado)}${reparto}${cambio > 0 ? `. Cambio: ${ui.dinero(cambio)}` : ""}.`;

    // El ticket sale de la base ya cobrada. Lo recibido se pasa porque es el
    // del último pago en efectivo.
    const ticket = await tickets.vistaPrevia(ordenActual.id, {
      titulo: "Cuenta cobrada completamente",
      mensaje,
      cerrar: "Continuar sin ticket",
      cobro: efectivo > 0 ? { recibido, cambio } : null,
      atendio: empleado.nombre
    });

    // Si no se pudo ni leer la orden, al menos se avisa lo cobrado.
    if (ticket === "error") {
      await ui.alerta(mensaje, { titulo: "Cuenta cobrada completamente", tono: "exito", aceptar: "Continuar" });
    }

    window.location.href = mesa ? "cuentas.html" : "pedidos.html";
    return;
  }

  $("recibido").value = "";
  $("montoEfectivo").value = "";
  calcularCambio();

  ui.toast(`Pago parcial registrado${reparto}${cambio > 0 ? ` · cambio ${ui.dinero(cambio)}` : ""}. Quedan productos pendientes.`, "exito", 6000);
}

// ==========================
// CAJA (plan 016)
// ==========================

async function revisarCaja() {
  const caja = await datos.cajaAbierta();
  // `undefined` = no se pudo consultar: no se bloquea; la base decide al cobrar.
  cajaCerrada = caja === null;
  $("avisoCaja").classList.toggle("oculto", !cajaCerrada);
  calcularTotales();
}

const fondoAbrirCaja = $("modalAbrirCaja");
let cerrarAbrirCaja = null;

fondoAbrirCaja.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarAbrirCaja && cerrarAbrirCaja()));
$("btnAbrirCaja").addEventListener("click", abrirCajaDesdeCobro);

function abrirCajaDesdeCobro() {
  $("acFondo").value = "";
  $("acFondo").removeAttribute("aria-invalid");
  $("acError").classList.add("oculto");
  cerrarAbrirCaja = ui.abrirModal(fondoAbrirCaja, { foco: "#acFondo" });
}

fondoAbrirCaja.querySelector("form").addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnConfirmarAbrirCaja"), async () => {
    const texto = $("acFondo").value.trim();
    const fondo = Number(texto);

    if (texto === "" || !Number.isFinite(fondo) || fondo < 0) {
      $("acFondo").setAttribute("aria-invalid", "true");
      $("acError").innerHTML = `${ui.icono("alerta", "icono-sm")}<span>Anota el fondo inicial; puede ser $0.00.</span>`;
      $("acError").classList.remove("oculto");
      $("acFondo").focus();
      return;
    }

    const abierta = await datos.abrirCaja(empleado.id, centavos(fondo));
    if (!abierta) {
      await revisarCaja();
      return;
    }

    cerrarAbrirCaja();
    ui.toast(`Caja abierta con ${ui.dinero(fondo)} · corte #${abierta.folio}`, "exito");
    await revisarCaja();
  });
});

$("btnCobrar").addEventListener("click", e => ui.ocupado(e.currentTarget, guardarVenta));

// ==========================
// COMANDA
// ==========================

// Editar en la pantalla de captura: ahí lo agregado sale en su propia comanda.
$("btnEditarPedido").addEventListener("click", () => {
  window.location.href = `tomar-orden.html?editar=${ordenActual.id}&volver=pos`;
});

$("btnComanda").addEventListener("click", e => ui.ocupado(e.currentTarget, async () => {
  await comandas.vistaPrevia(ordenActual.id);
  if (orden) mostrarDatosCliente();
}));

// ==========================
// MOSTRAR / OCULTAR PRODUCTOS
// ==========================

function toggleProductos() {
  // La clase va en el layout porque es el grid quien define las columnas.
  const ocultos = $("pos").classList.toggle("productos-ocultos");
  $("btnToggleProductos").setAttribute("aria-pressed", String(!ocultos));
  $("btnToggleProductos").querySelector("span").innerText = ocultos ? "Mostrar productos" : "Ocultar productos";
}

$("btnToggleProductos").addEventListener("click", toggleProductos);

document.querySelector(".pos-alternar").addEventListener("click", e => {
  const btn = e.target.closest("button[data-vista]");
  if (!btn) return;
  $("pos").dataset.vista = btn.dataset.vista;
  document.querySelectorAll(".pos-alternar button").forEach(b => {
    b.setAttribute("aria-pressed", String(b === btn));
  });
});

// ==========================
// NAVEGACIÓN
// ==========================

function volverACuentas() {
  localStorage.removeItem("ordenActual");
  window.location.href = mesa ? "cuentas.html" : "pedidos.html";
}

$("btnVolver").addEventListener("click", volverACuentas);

// ==========================
// INICIO
// ==========================

async function iniciarPOS() {
  cambiarMetodo("efectivo");
  await cargarOrden();
  await Promise.all([catalogo.cargar(), cargarPaquetes(), revisarCaja()]);
  // Una cuenta que quedó pagada sin cerrarse (por ejemplo, se editó desde
  // Pedidos y se quitó lo que faltaba) se cierra al abrirla.
  await cerrarSiYaPagada();
}

iniciarPOS();
