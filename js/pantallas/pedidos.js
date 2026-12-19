// Seguimiento de pedidos desde el POS (no es una pantalla de cocina: la
// cocina trabaja con la comanda impresa). Las órdenes abiertas de mesa y para
// llevar, en orden de llegada, en tres columnas: "Por preparar" (`pendiente`
// y `en_produccion`), "Comiendo" (`servido`, solo mesas) y "Listas"
// (`listo`: para llevar lista para entregar, mesa que pidió la cuenta). Una
// orden ya `entregado` no aparece.
//
// Cuatro cosas distintas que no se mezclan: preparación (el botón de estado),
// edición (Editar, en tomar-orden), pago (Cobrar) e impresión (Comanda). Imprimir no cambia ninguna de
// las otras dos.

let ordenes = [];

// Tarjetas desplegadas: se respetan al repintar (buscar, marcar lista).
const abiertos = new Set();

const buscador = document.getElementById("buscadorPedidos");

buscador.addEventListener("input", pintarOrdenes);

async function cargarOrdenes() {
  const data = await datos.ordenesAbiertasDeCocina();

  if (!data) {
    ["cocinaPorPreparar", "cocinaComiendo", "cocinaListos"].forEach(id => {
      document.getElementById(id).innerHTML = ui.vacio("No se pudo cargar", "Revisa la conexión y usa «Actualizar».", "alerta");
    });
    return;
  }

  ordenes = data;
  document.getElementById("actualizado").innerText = `Actualizado a las ${ui.hora(new Date())}`;
  pintarOrdenes();
}

function pintarOrdenes() {
  const textoBusqueda = buscador.value.trim().toLowerCase();

  // El número es la posición en la cola (1, 2, 3…), como antes.
  const filtradas = ordenes
    .map((orden, index) => ({ orden, numero: index + 1 }))
    .filter(({ orden, numero }) => {
      const nombre = modeloOrden.cliente(orden).toLowerCase();
      const telefono = (orden.telefono_cliente || "").toLowerCase();
      const origen = modeloOrden.origen(orden).toLowerCase();
      const folio = ui.folio(orden).toLowerCase();

      return (
        String(numero).includes(textoBusqueda) ||
        nombre.includes(textoBusqueda) ||
        telefono.includes(textoBusqueda) ||
        origen.includes(textoBusqueda) ||
        folio.includes(textoBusqueda)
      );
    });

  const porPreparar = filtradas.filter(({ orden }) =>
    orden.estado_preparacion === "pendiente" || orden.estado_preparacion === "en_produccion"
  );

  const comiendo = filtradas.filter(({ orden }) => orden.estado_preparacion === "servido");
  const listos = filtradas.filter(({ orden }) => orden.estado_preparacion === "listo");

  document.getElementById("cuentaPorPreparar").innerText = porPreparar.length;
  document.getElementById("cuentaComiendo").innerText = comiendo.length;
  document.getElementById("cuentaListos").innerText = listos.length;

  pintarGrupo("cocinaPorPreparar", porPreparar, "No hay órdenes por preparar.");
  pintarGrupo("cocinaComiendo", comiendo, "No hay mesas comiendo.");
  pintarGrupo("cocinaListos", listos, "No hay órdenes listas.");
}

// Lo que lleva cada renglón, sin precios ni la "Combinada" (es dinero).
function itemsHtml(orden) {
  const items = (orden.orden_items || []).map(modeloOrden.renglon);

  if (items.length === 0) {
    return `<ul class="pedido-items"><li><span></span><span class="texto-tenue">Sin productos</span></li></ul>`;
  }

  return `<ul class="pedido-items">${items.map(r => {
    const detalle = modeloOrden.detalle(r);
    return `
      <li>
        <span class="pedido-cantidad">${r.cantidad}×</span>
        <span>
          <span class="pedido-producto">${ui.esc(r.nombre)}</span>
          ${detalle ? `<span class="pedido-mods">${ui.esc(detalle)}</span>` : ""}
          ${r.nota ? `<span class="renglon-nota">${ui.icono("nota", "icono-sm")}${ui.esc(r.nota)}</span>` : ""}
        </span>
      </li>`;
  }).join("")}</ul>`;
}

function tarjetaHtml(orden, numero) {
  const total = (orden.orden_items || []).reduce((sum, item) => sum + Number(item.cantidad) * Number(item.precio_unitario), 0);
  const est = modeloOrden.estado(orden.estado_preparacion, orden.tipo);
  const siguiente = modeloOrden.siguienteEstado(orden);
  const impresa = comandas.estado(orden.id);
  const nombre = modeloOrden.cliente(orden) || "Sin referencia";
  const piezas = (orden.orden_items || []).reduce((s, item) => s + Number(item.cantidad), 0);
  const tieneNotaRenglon = (orden.orden_items || []).some(item => item.notas);

  return `
    <article class="pedido">
      <header class="pedido-cabecera">
        <div>
          <h3>${numero}. ${ui.esc(nombre)}</h3>
          <div class="pedido-meta">
            <span class="insignia insignia-marca insignia-sin-punto">${ui.icono(orden.tipo === "local" ? "mesa" : "bolsa", "icono-sm")}${ui.esc(modeloOrden.origen(orden))}</span>
            <span class="pedido-hora">${ui.icono("reloj", "icono-sm")}${ui.hora(orden.created_at)} · ${ui.hace(orden.created_at)}</span>
          </div>
        </div>
        <div class="pedido-estado">
          <span class="insignia ${est.tono ? `insignia-${est.tono}` : ""}">${ui.esc(est.texto)}</span>
          <div class="pedido-folio">#${ui.folio(orden)}</div>
        </div>
      </header>

      <details class="pedido-detalle" data-orden="${orden.id}" ${abiertos.has(orden.id) ? "open" : ""}>
        <summary>
          <span class="flecha">${ui.icono("adelante", "icono-sm")}</span>
          <span>${piezas} producto${piezas === 1 ? "" : "s"}</span>
          ${orden.excepciones ? `<span class="insignia insignia-aviso">Excepción</span>` : ""}
          ${orden.notas || tieneNotaRenglon ? `<span class="insignia insignia-info">Notas</span>` : ""}
        </summary>

        ${itemsHtml(orden)}

        ${orden.telefono_cliente || orden.excepciones || orden.notas ? `
          <div class="pedido-notas">
            ${orden.excepciones ? `<div class="aviso-linea aviso-aviso">${ui.icono("alerta", "icono-sm")}<span><b>Excepción:</b> ${ui.esc(orden.excepciones)}</span></div>` : ""}
            ${orden.notas ? `<div class="aviso-linea">${ui.icono("nota", "icono-sm")}<span><b>Notas:</b> ${ui.esc(orden.notas)}</span></div>` : ""}
            ${orden.telefono_cliente ? `<span class="texto-sm texto-tenue">Tel. ${ui.esc(orden.telefono_cliente)}</span>` : ""}
          </div>` : ""}
      </details>

      <footer class="pedido-pie">
        <span>
          <strong class="importe">${ui.dinero(total)}</strong>
          <span class="insignia ${impresa ? "insignia-info" : ""}" title="Registro de este equipo">
            ${impresa ? `Comanda impresa${impresa.veces > 1 ? ` (${impresa.veces})` : ""}` : "Comanda sin imprimir"}
          </span>
        </span>
        <span class="pedido-acciones">
          <button type="button" class="btn btn-contorno btn-sm btn-icono" data-accion="comanda" data-orden="${orden.id}" aria-label="Comanda de la orden ${numero}" title="Ver o imprimir comanda">${ui.icono("imprimir", "icono-sm")}</button>
          <a class="btn btn-secundario btn-sm" href="tomar-orden.html?editar=${orden.id}&volver=pedidos">${ui.icono("editar", "icono-sm")}Editar</a>
          <button type="button" class="btn btn-secundario btn-sm" data-accion="abrir" data-orden="${orden.id}">${ui.icono("dinero", "icono-sm")}Cobrar</button>
          ${cancelaciones.sePuede(orden)
            ? `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="cancelar" data-orden="${orden.id}" aria-label="Cancelar el pedido ${numero}" title="Cancelar pedido">${ui.icono("cerrar", "icono-sm")}</button>`
            : ""}
          ${siguiente
            ? `<button type="button" class="btn btn-exito btn-sm" data-accion="estado" data-estado="${siguiente.valor}" data-orden="${orden.id}">${ui.icono(siguiente.icono, "icono-sm")}${ui.esc(siguiente.texto)}</button>`
            : ""}
        </span>
      </footer>
    </article>`;
}

function pintarGrupo(contenedorId, lista, vacio) {
  const contenedor = document.getElementById(contenedorId);

  contenedor.innerHTML = lista.length === 0
    ? ui.vacio(vacio, "", "check")
    : lista.map(({ orden, numero }) => tarjetaHtml(orden, numero)).join("");
}

document.querySelector(".tablero").addEventListener("click", e => {
  const btn = e.target.closest("button[data-accion]");
  if (!btn) return;

  const { accion, orden } = btn.dataset;

  if (accion === "estado") ui.ocupado(btn, () => cambiarEstado(orden, btn.dataset.estado));
  if (accion === "abrir") ui.ocupado(btn, () => abrirOrden(orden));
  if (accion === "cancelar") ui.ocupado(btn, async () => {
    const datosOrden = ordenes.find(o => o.id === orden);
    if (datosOrden && await cancelaciones.cancelar(datosOrden)) await cargarOrdenes();
  });
  if (accion === "comanda") ui.ocupado(btn, async () => {
    await comandas.vistaPrevia(orden);
    pintarOrdenes();
  });
});

document.querySelector(".tablero").addEventListener("toggle", e => {
  const detalle = e.target.closest?.("details.pedido-detalle");
  if (!detalle) return;
  if (detalle.open) abiertos.add(detalle.dataset.orden);
  else abiertos.delete(detalle.dataset.orden);
}, true);

document.getElementById("btnActualizar").addEventListener("click", e => ui.ocupado(e.currentTarget, cargarOrdenes));

async function cambiarEstado(ordenId, estado) {
  const orden = ordenes.find(o => o.id === ordenId);
  const ok = await datos.cambiarEstadoPreparacion(empleado.token, ordenId, estado);

  if (!ok) return;

  ui.toast(`Orden #${ui.folio(orden || ordenId)}: ${modeloOrden.estado(estado, orden?.tipo).texto}`, "exito");
  await cargarOrdenes();
}

async function abrirOrden(ordenId) {
  const data = await datos.ordenPorId(ordenId, "Error al abrir la orden");

  if (!data) return;

  // El POS usa `mesa` solo para volver a la pantalla de cuentas. Una orden para
  // llevar no tiene, y dejar la de antes manda al empleado a otra mesa.
  if (data.tipo === "local" && data.mesa_id) {
    const mesa = await datos.mesaPorId(data.mesa_id);

    if (mesa) {
      localStorage.setItem("mesa", JSON.stringify(mesa));
    }
  } else {
    localStorage.removeItem("mesa");
  }

  localStorage.setItem("ordenActual", JSON.stringify(data));
  window.location.href = "pos.html";
}

cargarOrdenes();
