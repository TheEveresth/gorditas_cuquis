let productos = [];
let categorias = [];
let categoriaActual = "todos";

let paquetes = [];
let paqueteActivoId = null;


document.getElementById("tipoPedido").addEventListener("change", cambiarTipoPedido);

// ==========================
// CARGAS INICIALES
// ==========================

async function cargarCategorias() {
  const data = await datos.categoriasActivas();

  if (!data) return;

  categorias = data;
  mostrarCategorias();
}

async function cargarProductos() {
  const [data] = await Promise.all([
    datos.productosActivos(),
    gorditas.cargar()
  ]);

  if (!data) return;

  productos = data;
  mostrarProductos();
}

async function cargarMesas() {
  const data = await datos.mesasActivas();

  if (!data) return;

  const mesaSelect = document.getElementById("mesaSelect");
  mesaSelect.innerHTML = "";

  data.forEach(mesa => {
    const option = document.createElement("option");
    option.value = mesa.id;
    option.textContent = `Mesa ${mesa.numero}`;
    mesaSelect.appendChild(option);
  });

  preseleccionarMesaDeContexto();
}

// Si llegamos desde una mesa (Mesas -> Ver mesa -> Tomar nueva orden), la orden
// es de ESA mesa: se preselecciona para no guardarla en otra por descuido, que
// antes pasaba callado (.docs/003_deuda/011_TomarOrdenPierdeLaMesa.md).
// El origen viaja en la URL y no en `localStorage` a proposito: la mesa que se
// visito hace rato sigue guardada, y se colaria en un pedido para llevar.
// Se llama al final de cargarMesas porque necesita las opciones ya pintadas.
function preseleccionarMesaDeContexto() {
  const origen = new URLSearchParams(window.location.search).get("origen");

  if (origen !== "mesa") return;

  const mesaContexto = JSON.parse(localStorage.getItem("mesa") || "null");

  if (!mesaContexto || !mesaContexto.id) return;

  const mesaSelect = document.getElementById("mesaSelect");
  const existe = [...mesaSelect.options].some(o => o.value === mesaContexto.id);

  if (!existe) return;

  document.getElementById("tipoPedido").value = "local";
  mesaSelect.value = mesaContexto.id;

  cambiarTipoPedido();
}

// ==========================
// CATEGORÍAS / PRODUCTOS
// ==========================

function mostrarCategorias() {
  const contenedor = document.getElementById("categorias");
  contenedor.innerHTML = "";

  const btnTodos = document.createElement("button");
  btnTodos.classList.add("btn-small");
  btnTodos.innerText = "Todos";
  btnTodos.onclick = () => {
    categoriaActual = "todos";
    mostrarProductos();
  };
  contenedor.appendChild(btnTodos);

  categorias.forEach(cat => {
    const btn = document.createElement("button");
    btn.classList.add("btn-small");
    btn.innerText = cat.nombre;

    btn.onclick = () => {
      categoriaActual = cat.id;
      mostrarProductos();
    };

    contenedor.appendChild(btn);
  });
}

function mostrarProductos() {
  const contenedor = document.getElementById("productos");
  contenedor.innerHTML = "";

  const productosFiltrados = productos.filter(producto => {
    if (categoriaActual === "todos") return true;
    return producto.categoria_id === categoriaActual;
  });

  if (productosFiltrados.length === 0) {
    contenedor.innerHTML = "<p>No hay productos en esta categoría.</p>";
    return;
  }

  productosFiltrados.forEach(producto => {
    if (gorditas.llevaGuisos(producto)) {
      gorditas.pintarBotones(contenedor, producto, agregarGorditaAlCarrito, puedeAbrirGordita);
      return;
    }

    const btn = document.createElement("button");
    btn.classList.add("producto-btn");

    btn.innerHTML = `
      <strong>${producto.nombre}</strong>
      <span>$${Number(producto.precio_venta).toFixed(2)}</span>
    `;

    btn.addEventListener("click", () => agregarAlPaqueteActivo(producto));

    contenedor.appendChild(btn);
  });
}

// ==========================
// PAQUETES
// ==========================

function crearPaquete() {
  const numero = paquetes.length + 1;

  const paquete = {
    idLocal: `paquete_${Date.now()}`,
    nombre: `Paquete ${numero}`,
    items: []
  };

  paquetes.push(paquete);
  paqueteActivoId = paquete.idLocal;

  mostrarPaquetes();
  mostrarCarrito();
}

function obtenerPaqueteActivo() {
  return paquetes.find(p => p.idLocal === paqueteActivoId);
}

function cambiarPaqueteActivo(idLocal) {
  paqueteActivoId = idLocal;
  mostrarPaquetes();
  mostrarCarrito();
}

function mostrarPaquetes() {
  const contenedor = document.getElementById("paquetesTabs");
  contenedor.innerHTML = "";

  paquetes.forEach(paquete => {
    const btn = document.createElement("button");
    btn.classList.add("btn-small");

    if (paquete.idLocal === paqueteActivoId) {
      btn.style.background = "var(--amarillo-ocre)";
      btn.style.fontWeight = "bold";
    }

    btn.innerText = paquete.nombre;
    btn.onclick = () => cambiarPaqueteActivo(paquete.idLocal);

    contenedor.appendChild(btn);
  });
}

// ==========================
// CARRITO POR PAQUETE
// ==========================

function agregarAlPaqueteActivo(producto) {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) {
    alert("Primero crea un paquete");
    return;
  }

  const itemExistente = paquete.items.find(item => item.id === producto.id && !item.esRapido);

  if (itemExistente) {
    itemExistente.cantidad += 1;
    itemExistente.total = itemExistente.cantidad * itemExistente.precio_unitario;
  } else {
    paquete.items.push({
      id: producto.id,
      producto_id: producto.id,
      nombre: producto.nombre,
      cantidad: 1,
      precio_unitario: Number(producto.precio_venta),
      total: Number(producto.precio_venta),
      esRapido: false
    });
  }

  mostrarCarrito();
}

function mostrarCarrito() {
  const contenedor = document.getElementById("carrito");
  contenedor.innerHTML = "";

  if (paquetes.length === 0) {
    contenedor.innerHTML = "<p>No hay paquetes creados.</p>";
    calcularTotal();
    return;
  }

  paquetes.forEach(paquete => {
    const bloque = document.createElement("div");
    bloque.classList.add("carrito-item");

    const totalPaquete = paquete.items.reduce((sum, item) => sum + item.total, 0);

    let itemsHtml = "";

    if (paquete.items.length === 0) {
      itemsHtml = "<p>Sin productos.</p>";
    } else {
      itemsHtml = paquete.items.map(item => `
        <div class="carrito-item-header">
          <span>${item.nombre}</span>
          <span>$${item.total.toFixed(2)}</span>
        </div>
        ${item.detalle ? `<div class="carrito-item-detalle">${item.detalle}</div>` : ""}

        <div class="carrito-controles">
          <button class="btn-small" onclick="restarProducto('${paquete.idLocal}', '${item.id}')">-</button>
          <strong>${item.cantidad}</strong>
          <button class="btn-small" onclick="sumarProducto('${paquete.idLocal}', '${item.id}')">+</button>
          <button class="btn-small" onclick="eliminarProducto('${paquete.idLocal}', '${item.id}')">Eliminar</button>
        </div>
      `).join("");
    }

    bloque.innerHTML = `
      <div class="carrito-item-header">
        <strong>${paquete.nombre}</strong>
        <strong>$${totalPaquete.toFixed(2)}</strong>
      </div>

      ${itemsHtml}
    `;

    contenedor.appendChild(bloque);
  });

  calcularTotal();
}

function sumarProducto(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  if (!paquete) return;

  const item = paquete.items.find(i => i.id === itemId);
  if (!item) return;

  item.cantidad += 1;
  item.total = item.cantidad * item.precio_unitario;

  mostrarCarrito();
}

function restarProducto(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  if (!paquete) return;

  const item = paquete.items.find(i => i.id === itemId);
  if (!item) return;

  item.cantidad -= 1;

  if (item.cantidad <= 0) {
    paquete.items = paquete.items.filter(i => i.id !== itemId);
  } else {
    item.total = item.cantidad * item.precio_unitario;
  }

  mostrarCarrito();
}

function eliminarProducto(paqueteId, itemId) {
  const paquete = paquetes.find(p => p.idLocal === paqueteId);
  if (!paquete) return;

  paquete.items = paquete.items.filter(i => i.id !== itemId);
  mostrarCarrito();
}

function vaciarCarrito() {
  paquetes = [];
  paqueteActivoId = null;
  crearPaquete();
}

// ==========================
// GORDITA
// ==========================
// El panel y el precio viven en js/core/gordita.js. Aqui solo se decide que
// pasa con la gordita armada: va al carrito del paquete activo.

function puedeAbrirGordita() {
  if (obtenerPaqueteActivo()) return true;
  alert("Primero crea un paquete");
  return false;
}

function agregarGorditaAlCarrito(g) {
  const paquete = obtenerPaqueteActivo();
  if (!paquete) return;

  // La misma gordita con lo mismo suma cantidad en lugar de abrir otro renglon.
  const existente = paquete.items.find(item => item.claveGordita === g.clave);

  if (existente) {
    existente.cantidad += 1;
    existente.total = existente.cantidad * existente.precio_unitario;
  } else {
    paquete.items.push({
      id: `gordita_${Date.now()}`,
      producto_id: g.producto_id,
      nombre: g.nombre,
      detalle: g.detalle,
      claveGordita: g.clave,
      modificadores: g.modificadores,
      notas: g.notas,
      cantidad: 1,
      precio_unitario: g.precio_unitario,
      total: g.precio_unitario,
      esRapido: false
    });
  }

  mostrarCarrito();
}

// ==========================
// PRODUCTO RÁPIDO
// ==========================

function abrirProductoRapido() {
  document.getElementById("productoRapidoNombre").value = "";
  document.getElementById("productoRapidoPrecio").value = "";
  document.getElementById("modalProductoRapido").style.display = "grid";
}

function cerrarProductoRapido() {
  document.getElementById("modalProductoRapido").style.display = "none";
}

function agregarProductoRapido() {
  const paquete = obtenerPaqueteActivo();

  if (!paquete) {
    alert("Primero crea un paquete");
    return;
  }

  const nombre = document.getElementById("productoRapidoNombre").value.trim();
  const precio = Number(document.getElementById("productoRapidoPrecio").value);

  if (!nombre) {
    alert("Escribe el nombre del producto");
    return;
  } 

  if (!precio || precio <= 0) {
    alert("Ingresa un precio válido");
    return;
  }

  paquete.items.push({
    id: `rapido_${Date.now()}`,
    producto_id: null,
    nombre,
    cantidad: 1,
    precio_unitario: precio,
    total: precio,
    esRapido: true
  });

  cerrarProductoRapido();
  mostrarCarrito();
}

// ==========================
// FORMULARIO
// ==========================

function cambiarTipoPedido() {
  const tipo = document.getElementById("tipoPedido").value;
  const grupoMesa = document.getElementById("grupoMesa");

  grupoMesa.style.display = tipo === "local" ? "block" : "none";
}

function calcularTotal() {
  const total = paquetes.reduce((sum, paquete) => {
    const totalPaquete = paquete.items.reduce((s, item) => s + item.total, 0);
    return sum + totalPaquete;
  }, 0);

  document.getElementById("total").innerText = total.toFixed(2);
  return total;
}

// ==========================
// GUARDAR ORDEN
// ==========================

async function guardarOrden() {
  const tieneProductos = paquetes.some(paquete => paquete.items.length > 0);

  if (!tieneProductos) {
    alert("Agrega al menos un producto");
    return;
  }

  const tipo = document.getElementById("tipoPedido").value;
  const nombreCliente = document.getElementById("nombreCliente").value.trim();
  const telefonoCliente = document.getElementById("telefonoCliente").value.trim();
  const excepciones = document.getElementById("excepciones").value.trim();
  const notas = document.getElementById("notas").value.trim();

  if (!nombreCliente) {
    alert("Ingresa el nombre del cliente");
    return;
  }

  const total = calcularTotal();

  let mesaId = null;
  let estadoPreparacion = "pendiente";

  if (tipo === "local") {
    mesaId = document.getElementById("mesaSelect").value;

    if (!mesaId) {
      alert("Selecciona una mesa");
      return;
    }

    estadoPreparacion = "pendiente";
  }

  if (tipo === "para_llevar") {
    estadoPreparacion = "en_produccion";
  }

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

  for (const paquete of paquetes) {
    if (paquete.items.length === 0) continue;

    const paqueteGuardado = await datos.crearPaquete(
      orden.id,
      paquete.nombre,
      "La orden se creó, pero hubo error al guardar paquetes"
    );

    if (!paqueteGuardado) return;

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

      if (!guardados) return;
    }

    // Uno por uno: cada gordita necesita el id de su renglon para guardar lo que lleva.
    for (const item of conModificadores) {
      const guardado = await datos.agregarItemConModificadores(
        renglon(item),
        item.modificadores,
        "La orden se creó, pero hubo error al guardar una gordita"
      );

      if (!guardado) return;
    }
  }

  alert("Orden guardada correctamente");

  paquetes = [];
  paqueteActivoId = null;
  crearPaquete();

  if (tipo === "local") {
    const mesaSeleccionada = await datos.mesaPorId(mesaId);

    if (!mesaSeleccionada) return;

    localStorage.setItem("mesa", JSON.stringify(mesaSeleccionada));
    window.location.href = "cuentas.html";
  } else {
    window.location.href = "pedidos.html";
  }
}

// ==========================
// INICIO
// ==========================

cargarCategorias();
cargarProductos();
cargarMesas();
cambiarTipoPedido();
crearPaquete();