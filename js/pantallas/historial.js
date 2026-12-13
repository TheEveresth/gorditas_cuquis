// Historial de pedidos: todas las órdenes, de cualquier estado, la más nueva
// primero. Los filtros se combinan como se quiera (número, nombre, teléfono,
// fechas, estado) y la consulta la hace la base, no este navegador: así
// alcanza para meses de órdenes. Las fechas son las de ALTA de la orden.
//
// Desde el detalle de una orden se puede ver o reimprimir su comanda, el
// ticket (si ya se cobró), o editarla o cobrarla (si sigue abierta).

const POR_PAGINA = 50;

const $ = id => document.getElementById(id);

let filtros = {};
let filas = [];
let total = 0;

// ---------- filtros ----------

$("filtroFolio").addEventListener("input", e => { e.target.value = e.target.value.replace(/\D/g, ""); });
$("filtroTelefono").addEventListener("input", e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10); });

// "2026-12-12" -> medianoche local de ese día.
function diaLocal(valor, diasExtra = 0) {
  if (!valor) return null;
  const [a, m, d] = valor.split("-").map(Number);
  return new Date(a, m - 1, d + diasExtra);
}

function leerFiltros() {
  const desde = $("filtroDesde").value;
  const hasta = $("filtroHasta").value;

  if (desde && hasta && desde > hasta) {
    return { error: "La fecha «Desde» no puede ser posterior a «Hasta».", campo: $("filtroDesde") };
  }

  return {
    folio: Number($("filtroFolio").value) || null,
    nombre: $("filtroNombre").value.replace(/\s+/g, " ").trim(),
    telefono: $("filtroTelefono").value.trim(),
    desde: diaLocal(desde),
    // "Hasta" incluye el día completo: se busca antes de la medianoche siguiente.
    hasta: diaLocal(hasta, 1),
    estado: $("filtroEstado").value
  };
}

function mostrarError(texto, campo) {
  const error = $("filtroError");
  error.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
  error.classList.toggle("oculto", !texto);
  if (campo) campo.focus();
}

$("formFiltros").addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnBuscar"), buscar);
});

$("btnLimpiar").addEventListener("click", () => {
  $("formFiltros").reset();
  mostrarError("");
  ui.ocupado($("btnBuscar"), buscar);
});

$("btnMas").addEventListener("click", e => ui.ocupado(e.currentTarget, () => cargar(filas.length)));

// ---------- consulta ----------

async function buscar() {
  const leidos = leerFiltros();
  if (leidos.error) {
    mostrarError(leidos.error, leidos.campo);
    return;
  }

  mostrarError("");
  filtros = leidos;
  filas = [];
  $("resultados").innerHTML = ui.cargando("Buscando…");
  await cargar(0);
}

async function cargar(inicio) {
  const resultado = await datos.historialOrdenes(filtros, { inicio, limite: POR_PAGINA });

  if (!resultado) {
    if (inicio === 0) {
      $("resultados").innerHTML = ui.vacio("No se pudo consultar", "Revisa la conexión y vuelve a buscar.", "alerta");
    }
    return;
  }

  filas = inicio === 0 ? resultado.filas : filas.concat(resultado.filas);
  total = resultado.total;
  pintar();
}

// ---------- pintar ----------

function totalDe(orden) {
  return (orden.orden_items || []).reduce((s, i) => s + Number(i.cantidad) * Number(i.precio_unitario), 0);
}

function estadoDe(orden) {
  if (orden.estado === "cerrada") return { texto: "Cobrada", tono: "" };
  if (orden.estado === "cancelada") return { texto: "Cancelada", tono: "peligro" };
  return modeloOrden.estado(orden.estado_preparacion, orden.tipo);
}

function fechaHora(valor) {
  return new Date(valor).toLocaleString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function hayFiltros() {
  return Boolean(filtros.folio || filtros.nombre || filtros.telefono || filtros.desde || filtros.hasta || filtros.estado);
}

const ordenes = n => `${n} ${n === 1 ? "orden" : "órdenes"}`;

function pintar() {
  $("conteo").innerText = total === 0 ? "" : `${filas.length} de ${ordenes(total)}`;
  $("resumenHistorial").innerText = hayFiltros()
    ? `${ordenes(total)} con los filtros elegidos`
    : "Todas las órdenes, sin importar su estado";
  $("pieMas").classList.toggle("oculto", filas.length >= total);

  if (filas.length === 0) {
    $("resultados").innerHTML = hayFiltros()
      ? ui.vacio("Sin resultados", "Ninguna orden cumple con esos filtros.", "buscar")
      : ui.vacio("Todavía no hay órdenes", "", "orden");
    return;
  }

  $("resultados").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla historial-tabla">
        <thead>
          <tr>
            <th scope="col">Orden</th>
            <th scope="col">Fecha</th>
            <th scope="col">Origen</th>
            <th scope="col">Cliente</th>
            <th scope="col">Teléfono</th>
            <th scope="col">Estado</th>
            <th scope="col" class="num">Total</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${filas.map(orden => {
            const est = estadoDe(orden);
            return `
              <tr>
                <td><span class="pedido-folio">#${ui.esc(ui.folio(orden))}</span></td>
                <td class="texto-tenue">${fechaHora(orden.created_at)}</td>
                <td>${ui.esc(modeloOrden.origen(orden))}</td>
                <td>${ui.esc(modeloOrden.cliente(orden) || "Sin nombre")}</td>
                <td class="texto-tenue">${ui.esc(orden.telefono_cliente || "—")}</td>
                <td><span class="insignia ${est.tono ? `insignia-${est.tono}` : ""}">${ui.esc(est.texto)}</span></td>
                <td class="num importe">${ui.dinero(totalDe(orden))}</td>
                <td class="acciones-celda">
                  <button type="button" class="btn btn-secundario btn-sm" data-orden="${orden.id}">Ver</button>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

// ---------- detalle ----------

$("resultados").addEventListener("click", e => {
  const btn = e.target.closest("button[data-orden]");
  if (btn) ui.ocupado(btn, () => verDetalle(btn.dataset.orden));
});

const METODO = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia: "Transferencia", otro: "Otro" };

// Nombres del personal (datos.nombresEmpleados): se cargan con la primera
// búsqueda y se reusan en cada detalle.
let nombres = null;

function quien(id) {
  if (!id) return "";
  return (nombres && nombres.get(id)) || (id === empleado.id ? empleado.nombre : "");
}

// Por qué se canceló, quién lo pidió y quién autorizó.
function cancelacionHtml(orden) {
  const motivo = cancelaciones.TEXTO_MOTIVO[orden.motivo_cancelacion] || "Sin motivo registrado";
  const pidio = quien(orden.cancelada_por);
  const autorizo = quien(orden.cancelacion_autorizo);

  return `
    <div class="aviso-linea aviso-peligro">
      ${ui.icono("alerta", "icono-sm")}
      <span><b>Cancelada:</b> ${ui.esc(motivo)}${orden.detalle_cancelacion ? ` · ${ui.esc(orden.detalle_cancelacion)}` : ""}
        ${pidio ? `<br><span class="texto-sm">Pidió: ${ui.esc(pidio)}</span>` : ""}
        ${autorizo ? `<br><span class="texto-sm">Autorizó: ${ui.esc(autorizo)}</span>` : ""}</span>
    </div>`;
}

async function verDetalle(ordenId) {
  const orden = filas.find(o => o.id === ordenId);
  if (!orden) return;

  const [paquetes, pagos] = await Promise.all([
    datos.paquetesDeOrden(ordenId),
    datos.pagosDeOrden(ordenId)
  ]);
  if (!paquetes || !pagos) return;

  if (!nombres) nombres = await datos.nombresEmpleados();

  const est = estadoDe(orden);
  const tomo = quien(orden.empleado_id);
  const renglones = paquetes.flatMap(p => (p.orden_items || []).map(item => ({ item, r: modeloOrden.renglon(item) })));

  const html = `
    <div class="historial-detalle">
      <p class="texto-sm texto-tenue">
        ${ui.esc(modeloOrden.origen(orden))} · ${fechaHora(orden.created_at)}
        ${orden.closed_at ? ` · ${orden.estado === "cancelada" ? "cancelada" : "cobrada"} ${fechaHora(orden.closed_at)}` : ""}
        · <span class="insignia ${est.tono ? `insignia-${est.tono}` : ""}">${ui.esc(est.texto)}</span>
        ${tomo ? `<br>Tomó la orden: ${ui.esc(tomo)}` : ""}
      </p>
      ${orden.estado === "cancelada" ? cancelacionHtml(orden) : ""}
      ${renglones.length === 0
        ? `<p class="texto-tenue">Sin productos.</p>`
        : `<ul class="pedido-items">${renglones.map(({ item, r }) => {
            const detalle = modeloOrden.detalle(r);
            return `
              <li>
                <span class="pedido-cantidad">${r.cantidad}×</span>
                <span>
                  <span class="pedido-producto">${ui.esc(r.nombre)}</span>
                  ${detalle ? `<span class="pedido-mods">${ui.esc(detalle)}</span>` : ""}
                  ${r.nota ? `<span class="renglon-nota">${ui.icono("nota", "icono-sm")}${ui.esc(r.nota)}</span>` : ""}
                </span>
                <span class="importe">${ui.dinero(r.cantidad * Number(item.precio_unitario))}</span>
              </li>`;
          }).join("")}</ul>`}
      <div class="historial-totales">
        <div><span>Total</span><strong class="importe">${ui.dinero(totalDe(orden))}</strong></div>
        ${pagos.map(p => `<div class="texto-sm"><span>${ui.esc(METODO[p.metodo_pago] || p.metodo_pago)} · ${ui.hora(p.fecha)}${quien(p.cobrado_por) ? ` · cobró ${ui.esc(quien(p.cobrado_por))}` : ""}</span><span class="importe">${ui.dinero(p.monto)}</span></div>`).join("")}
      </div>
    </div>`;

  const acciones = [
    { texto: "Comanda", valor: "comanda", clase: "btn-contorno", icono: "imprimir" }
  ];
  if (orden.estado === "cerrada") acciones.push({ texto: "Ticket", valor: "ticket", clase: "btn-primario", icono: "imprimir" });
  if (orden.estado === "abierta" && pagos.length === 0 && cancelaciones.sePuede(orden)) {
    acciones.push({ texto: "Cancelar pedido", valor: "cancelar", clase: "btn-secundario", icono: "cerrar" });
  }
  if (orden.estado === "abierta") {
    acciones.push({ texto: "Editar", valor: "editar", clase: "btn-contorno", icono: "editar" });
    acciones.push({ texto: "Cobrar", valor: "abrir", clase: "btn-primario", icono: "dinero" });
  }

  const accion = await ui.dialogo({
    titulo: `Orden #${ui.folio(orden)} · ${modeloOrden.cliente(orden) || "Sin nombre"}`,
    html,
    tono: "info",
    nombreIcono: "orden",
    acciones,
    cerrable: true
  });

  if (accion === "comanda") await comandas.vistaPrevia(ordenId);
  if (accion === "ticket") await tickets.vistaPrevia(ordenId, { titulo: `Ticket · orden #${ui.folio(orden)}` });
  if (accion === "abrir") await abrirCuenta(ordenId);
  if (accion === "cancelar" && await cancelaciones.cancelar(orden)) await buscar();
  if (accion === "editar") window.location.href = `tomar-orden.html?editar=${ordenId}&volver=historial`;
}

// Igual que desde Pedidos: el cobro usa `ordenActual` y, si es de mesa, `mesa`.
async function abrirCuenta(ordenId) {
  const orden = await datos.ordenPorId(ordenId, "Error al abrir la orden");
  if (!orden) return;

  if (orden.estado !== "abierta") {
    ui.toast("Esta orden ya no está abierta", "aviso");
    return;
  }

  if (orden.tipo === "local" && orden.mesa_id) {
    const mesa = await datos.mesaPorId(orden.mesa_id);
    if (mesa) localStorage.setItem("mesa", JSON.stringify(mesa));
  } else {
    localStorage.removeItem("mesa");
  }

  localStorage.setItem("ordenActual", JSON.stringify(orden));
  window.location.href = "pos.html";
}

buscar();
