// Cuentas abiertas de una mesa. Una mesa puede tener varias cuentas, cada una
// se edita (tomar-orden.html?editar=) y se cobra (pos.html) por separado.

const mesa = JSON.parse(localStorage.getItem("mesa") || "null");

let cuentas = [];

if (!mesa) {
  window.location.href = "mesas.html";
}

const buscador = document.getElementById("buscadorCuentas");

document.getElementById("tituloMesa").innerText = `Mesa ${mesa?.numero ?? ""}`;

buscador.addEventListener("input", pintarCuentas);

async function cargarCuentas() {
  const data = await datos.cuentasAbiertasDeMesa(mesa.id);

  if (!data) {
    document.getElementById("cuentas").innerHTML = ui.vacio("No se pudieron cargar las cuentas", "Revisa la conexión y recarga la página.", "alerta");
    return;
  }

  cuentas = data;
  pintarCuentas();
}

// Suma de los renglones de la cuenta (lo pagado incluido), como antes.
function totalDe(orden) {
  return (orden.orden_items || []).reduce((sum, item) => sum + Number(item.cantidad) * Number(item.precio_unitario), 0);
}

function pintarCuentas() {
  const contenedor = document.getElementById("cuentas");
  const textoBusqueda = buscador.value.trim().toLowerCase();

  const total = cuentas.reduce((s, o) => s + totalDe(o), 0);
  document.getElementById("resumenCuentas").innerText = cuentas.length === 0
    ? "Sin cuentas abiertas"
    : `${cuentas.length} cuenta${cuentas.length === 1 ? "" : "s"} abierta${cuentas.length === 1 ? "" : "s"} · ${ui.dinero(total)}`;

  // El número de orden es su posición en la mesa (1, 2, 3…), en orden de llegada.
  const filtradas = cuentas
    .map((orden, index) => ({ orden, numero: index + 1 }))
    .filter(({ orden, numero }) => {
      const nombre = (orden.nombre_cliente || orden.referencia || "").toLowerCase();
      return String(numero).includes(textoBusqueda) || nombre.includes(textoBusqueda);
    });

  if (filtradas.length === 0) {
    contenedor.innerHTML = cuentas.length === 0
      ? ui.vacio("Esta mesa no tiene cuentas abiertas", "Usa «Nueva orden» para abrir una.", "mesa")
      : ui.vacio("Sin resultados", "No hay cuentas que coincidan con la búsqueda.", "buscar");
    return;
  }

  const filas = filtradas.map(({ orden, numero }) => {
    const nombreCliente = orden.nombre_cliente || orden.referencia || "Cliente sin nombre";

    return `
      <tr>
        <td><strong>${numero}</strong></td>
        <td><span class="pedido-folio">#${ui.folio(orden)}</span></td>
        <td class="cliente-celda"><strong>${ui.esc(nombreCliente)}</strong>
          <span class="texto-sm texto-tenue">${ui.hora(orden.created_at)}</span></td>
        <td class="notas-celda">${orden.notas ? ui.esc(orden.notas) : "—"}</td>
        <td class="num"><strong class="importe">${ui.dinero(totalDe(orden))}</strong></td>
        <td class="acciones-celda">
          <a class="btn btn-secundario btn-sm" href="tomar-orden.html?editar=${orden.id}&volver=cuentas">
            ${ui.icono("editar", "icono-sm")}Editar
          </a>
          <button type="button" class="btn btn-primario btn-sm" data-orden="${orden.id}">
            ${ui.icono("dinero", "icono-sm")}Cobrar
          </button>
          ${cancelaciones.sePuede(orden)
            ? `<button type="button" class="btn btn-fantasma btn-sm btn-icono" data-cancelar="${orden.id}" aria-label="Cancelar la cuenta ${numero}" title="Cancelar pedido">${ui.icono("cerrar", "icono-sm")}</button>`
            : ""}
        </td>
      </tr>`;
  }).join("");

  contenedor.innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla">
        <thead>
          <tr><th>Orden</th><th>Folio</th><th>Cliente</th><th>Notas</th><th class="num">Total actual</th><th></th></tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>
    </div>`;
}

document.getElementById("cuentas").addEventListener("click", e => {
  const cancelar = e.target.closest("button[data-cancelar]");
  if (cancelar) {
    ui.ocupado(cancelar, async () => {
      const orden = cuentas.find(o => o.id === cancelar.dataset.cancelar);
      if (orden && await cancelaciones.cancelar(orden)) await cargarCuentas();
    });
    return;
  }

  const btn = e.target.closest("button[data-orden]");
  if (btn) ui.ocupado(btn, () => abrirCuenta(btn.dataset.orden));
});

async function abrirCuenta(ordenId) {
  const data = await datos.ordenPorId(ordenId, "Error al abrir cuenta");

  if (!data) return;

  localStorage.setItem("ordenActual", JSON.stringify(data));
  window.location.href = "pos.html";
}

if (mesa) cargarCuentas();
