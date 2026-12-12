// Captura de una orden nueva, por paquetes. Todo vive en el navegador hasta
// "Guardar orden": ahí se crea la orden, sus paquetes y sus renglones.
// El catálogo lo pinta js/core/catalogo.js y la gordita la arma gordita.js.

// ==========================
// ESTADO
// ==========================
// Una sola fuente de verdad: `paquetes`. Los totales se derivan de aquí cada
// vez que se pinta; no se guardan aparte.

let paquetes = [];
let paqueteActivoId = null;
let tipoPedido = "para_llevar";
let consecutivo = 0;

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

// ==========================
// CARRITO POR PAQUETE
// ==========================

let consecutivoItem = 0;
const nuevoIdItem = prefijo => `${prefijo}_${Date.now()}_${++consecutivoItem}`;

function agregarAlPaqueteActivo(producto) {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) return;

  const itemExistente = paquete.items.find(item => item.producto_id === producto.id && !item.esRapido && !item.modificadores);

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

  item.cantidad += delta;

  if (item.cantidad <= 0) {
    paquete.items = paquete.items.filter(i => i.id !== itemId);
  }

  pintar();
}

function eliminarProducto(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  if (!paquete) return;

  paquete.items = paquete.items.filter(i => i.id !== itemId);
  pintar();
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

  return `
    <div class="renglon">
      <div>
        <div class="renglon-nombre">${ui.esc(item.nombre)}</div>
        ${item.esRapido ? `<span class="insignia insignia-sin-punto">Producto rápido</span>` : ""}
      </div>
      <div class="renglon-importe">
        ${ui.dinero(total)}
        <span class="renglon-unitario">${ui.dinero(item.precio_unitario)} c/u</span>
      </div>
      ${item.detalle ? `<div class="renglon-detalle">${detalleHtml(item)}</div>` : ""}
      <div class="renglon-controles">
        <div class="cantidad" role="group" aria-label="Cantidad de ${ui.esc(item.nombre)}">
          <button type="button" data-accion="menos" ${ids} aria-label="Uno menos">${ui.icono("menos", "icono-sm")}</button>
          <span>${item.cantidad}</span>
          <button type="button" data-accion="mas" ${ids} aria-label="Uno más">${ui.icono("mas", "icono-sm")}</button>
        </div>
        <span class="separador"></span>
        ${item.seleccion ? `<button type="button" class="btn btn-fantasma btn-sm" data-accion="editar" ${ids}>${ui.icono("editar", "icono-sm")}Editar</button>` : ""}
        <button type="button" class="btn btn-fantasma btn-sm btn-icono" data-accion="eliminar" ${ids} aria-label="Eliminar ${ui.esc(item.nombre)}">${ui.icono("borrar", "icono-sm")}</button>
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
        <button type="button" class="paquete-cabecera" data-accion="activar" data-paquete="${paquete.idLocal}" aria-pressed="${activo}">
          <span class="paquete-titulo">${ui.icono("paquete", "icono-sm")}${ui.esc(paquete.nombre)}
            ${activo ? `<span class="insignia insignia-marca">Activo</span>` : ""}</span>
          <span class="importe">${ui.dinero(totalPaquete)}</span>
        </button>
        ${paquete.items.length === 0
          ? `<div class="paquete-vacio">Sin productos. ${activo ? "Elige del catálogo." : "Tócalo para activarlo."}</div>`
          : paquete.items.map(item => renglonHtml(paquete, item)).join("")}
      </section>`;
  }).join("");
}

$("carrito").addEventListener("click", e => {
  const btn = e.target.closest("[data-accion]");
  if (!btn) return;

  const { accion, paquete, item } = btn.dataset;

  if (accion === "activar") cambiarPaqueteActivo(paquete);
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
  const tieneProductos = paquetes.some(paquete => paquete.items.length > 0);

  if (!tieneProductos) {
    ui.toast("Agrega al menos un producto", "aviso");
    return;
  }

  const tipo = tipoPedido;
  const nombreCliente = $("nombreCliente").value.trim();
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

  // La comanda sale de la orden ya guardada, no de este carrito.
  const accion = await ui.dialogo({
    titulo: "Orden guardada",
    mensaje: `Folio #${ui.folio(orden.id)} · ${tipo === "local" ? "En mesa" : "Para llevar"} · ${ui.dinero(total)}`,
    tono: "exito",
    acciones: [
      { texto: "Continuar sin imprimir", valor: "seguir", clase: "btn-secundario" },
      { texto: "Imprimir comanda", valor: "imprimir", clase: "btn-primario", icono: "imprimir" }
    ]
  });

  if (accion === "imprimir") {
    await comandas.imprimir(orden.id);
  }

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

// Devuelve true si se guardaron todos los paquetes y renglones.
async function guardarRenglones(orden) {
  for (const paquete of paquetes) {
    if (paquete.items.length === 0) continue;

    const paqueteGuardado = await datos.crearPaquete(
      orden.id,
      paquete.nombre,
      "La orden se creó, pero hubo error al guardar paquetes"
    );

    if (!paqueteGuardado) return false;

    const renglon = item => ({
      orden_id: orden.id,
      paquete_id: paqueteGuardado.id,
      producto_id: item.esRapido ? null : item.producto_id,
      nombre_personalizado: item.esRapido ? item.nombre : null,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
      notas: item.notas || null
    });

    const planos = paquete.items.filter(item => !item.modificadores);
    const conModificadores = paquete.items.filter(item => item.modificadores);

    if (planos.length > 0) {
      const guardados = await datos.agregarItems(
        planos.map(renglon),
        "La orden se creó, pero hubo error al guardar productos"
      );

      if (!guardados) return false;
    }

    // Uno por uno: cada gordita necesita el id de su renglón para guardar lo que lleva.
    for (const item of conModificadores) {
      const guardado = await datos.agregarItemConModificadores(
        renglon(item),
        item.modificadores,
        "La orden se creó, pero hubo error al guardar una gordita"
      );

      if (!guardado) return false;
    }
  }

  return true;
}

$("btnGuardar").addEventListener("click", e => ui.ocupado(e.currentTarget, guardarOrden));

// Salir con productos sin guardar pide confirmación del navegador.
window.addEventListener("beforeunload", e => {
  if (paquetes.some(p => p.items.length > 0)) {
    e.preventDefault();
    e.returnValue = "";
  }
});

// ==========================
// INICIO
// ==========================

crearPaquete();
cargarMesas();
catalogo.cargar();
