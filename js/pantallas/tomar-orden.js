let productos = [];
let categorias = [];
let categoriaActual = "todos";

let paquetes = [];
let paqueteActivoId = null;

// { grupos, modificadores, excepciones }: lo que hace falta para armar el precio
// de la gordita. Si no carga, la gordita no se muestra (no se cobra a ciegas).
let catalogoMods = null;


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
  const [data, mods] = await Promise.all([
    datos.productosActivos(),
    datos.catalogoModificadores()
  ]);

  if (!data) return;

  catalogoMods = mods;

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
    if (llevaGuisos(producto)) {
      pintarBotonesDeGuiso(contenedor, producto);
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
// GORDITA (plan 013, paso 5)
// ==========================
// La gordita es UN producto con grupos de modificadores (tortilla, guiso,
// extra). En la rejilla se pinta un boton por guiso: "Gordita de rajas" es la
// gordita con ese guiso ya elegido, no un producto aparte.
// El cajero no decide la comision: el precio lo arma armarPrecioGordita() con
// las reglas del catalogo (.docs/001_arquitectura/reglas-negocio.md).

// Lo que se esta capturando: { producto, elegidos: { <grupo>: [modificador] }, nota }
let gordita = null;

function llevaGuisos(producto) {
  return Array.isArray(producto.grupos_modificadores)
    && producto.grupos_modificadores.includes("guiso");
}

function grupoMods(clave) {
  return catalogoMods.grupos.find(g => g.clave === clave);
}

// Vienen ordenados por precio_delta (Maiz antes que Harina).
function modsDeGrupo(clave) {
  return catalogoMods.modificadores.filter(m => m.grupo === clave);
}

// Los guisos se muestran por nombre, para encontrarlos rapido.
function guisosOrdenados() {
  return [...modsDeGrupo("guiso")].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// "Gordita de rajas, frijoles rojos y chicharrón"
function nombreGordita(producto, guisos) {
  const nombres = guisos.map(g => g.nombre.toLowerCase());
  const lista = nombres.length > 1
    ? `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`
    : nombres[0];

  return `${producto.nombre} de ${lista}`;
}

// La tortilla mas barata (Maiz) viene marcada.
function eleccionInicial(producto, guiso) {
  const elegidos = {};

  producto.grupos_modificadores.forEach(clave => {
    elegidos[clave] = [];
  });

  if (elegidos.tortilla) {
    const tortillas = modsDeGrupo("tortilla");
    if (tortillas.length > 0) elegidos.tortilla = [tortillas[0]];
  }

  elegidos.guiso = [guiso];
  return elegidos;
}

function esParejaSinComision(a, b) {
  return catalogoMods.excepciones.some(e =>
    (e.modificador_id === a.id && e.con_modificador_id === b.id) ||
    (e.modificador_id === b.id && e.con_modificador_id === a.id)
  );
}

// Devuelve { precio, renglones }. `renglones` es lo que se guarda en
// orden_item_modificadores, con el precio_delta QUE SE COBRO, de modo que
// precio = precio_venta + suma de los precio_delta.
// Con dos o mas del mismo grupo y precio_combinada > 0, se cobra la combinada
// una vez EN LUGAR de los deltas; salvo que sean exactamente dos y formen una
// pareja sin comision, que no cobra nada.
function armarPrecioGordita(producto, elegidos) {
  const renglones = [];

  const claves = [...producto.grupos_modificadores].sort((a, b) => {
    const ga = grupoMods(a), gb = grupoMods(b);
    return (ga ? ga.orden : 0) - (gb ? gb.orden : 0);
  });

  claves.forEach(clave => {
    const grupo = grupoMods(clave);
    const sel = elegidos[clave] || [];
    const combinada = grupo ? Number(grupo.precio_combinada) : 0;

    if (sel.length >= 2 && combinada > 0) {
      sel.forEach(m => renglones.push({ modificador_id: m.id, nombre: m.nombre, precio_delta: 0 }));

      const pareja = sel.length === 2 && esParejaSinComision(sel[0], sel[1]);

      if (!pareja) {
        renglones.push({ modificador_id: null, nombre: "Combinada", precio_delta: combinada });
      }
      return;
    }

    sel.forEach(m => renglones.push({
      modificador_id: m.id,
      nombre: m.nombre,
      precio_delta: Number(m.precio_delta)
    }));
  });

  const precio = Number(producto.precio_venta)
    + renglones.reduce((s, r) => s + r.precio_delta, 0);

  return { precio, renglones };
}

function pintarBotonesDeGuiso(contenedor, producto) {
  if (!catalogoMods) return;

  guisosOrdenados().forEach(guiso => {
    const { precio } = armarPrecioGordita(producto, eleccionInicial(producto, guiso));

    const btn = document.createElement("button");
    btn.classList.add("producto-btn");

    const titulo = document.createElement("strong");
    titulo.innerText = nombreGordita(producto, [guiso]);

    const importe = document.createElement("span");
    importe.innerText = `$${precio.toFixed(2)}`;

    btn.append(titulo, importe);
    btn.addEventListener("click", () => abrirGordita(producto, guiso));

    contenedor.appendChild(btn);
  });
}

function abrirGordita(producto, guiso) {
  if (!obtenerPaqueteActivo()) {
    alert("Primero crea un paquete");
    return;
  }

  gordita = { producto, elegidos: eleccionInicial(producto, guiso) };

  document.getElementById("gorditaNota").value = "";
  document.getElementById("gorditaCombinar").classList.add("oculto");
  pintarGordita();
  document.getElementById("modalGordita").classList.remove("oculto");
}

function cerrarGordita() {
  gordita = null;
  document.getElementById("modalGordita").classList.add("oculto");
}

// Tocar un modificador: en un grupo de uno lo reemplaza; en los demas lo pone
// o lo quita, respetando minimo y maximo del grupo.
function elegirModificador(clave, modId) {
  const grupo = grupoMods(clave);
  const mod = catalogoMods.modificadores.find(m => m.id === modId);
  const sel = gordita.elegidos[clave];

  if (!grupo || !mod || !sel) return;

  const yaEsta = sel.some(m => m.id === modId);

  if (grupo.maximo === 1) {
    gordita.elegidos[clave] = [mod];
  } else if (yaEsta) {
    if (sel.length > grupo.minimo) {
      gordita.elegidos[clave] = sel.filter(m => m.id !== modId);
    }
  } else if (grupo.maximo === null || sel.length < grupo.maximo) {
    sel.push(mod);
  }

  if (clave === "guiso") {
    document.getElementById("gorditaCombinar").classList.add("oculto");
  }

  pintarGordita();
}

function alternarCombinar() {
  document.getElementById("gorditaCombinar").classList.toggle("oculto");
}

function botonModificador(clave, mod, elegido, texto) {
  const btn = document.createElement("button");
  btn.classList.add("btn-small");
  if (elegido) btn.classList.add("elegido");
  btn.innerText = texto;
  btn.onclick = () => elegirModificador(clave, mod.id);
  return btn;
}

function textoConPrecio(mod) {
  const delta = Number(mod.precio_delta);
  return delta > 0 ? `${mod.nombre} +$${delta.toFixed(0)}` : mod.nombre;
}

function pintarGordita() {
  const { producto, elegidos } = gordita;
  const guisos = elegidos.guiso;
  const grupoGuiso = grupoMods("guiso");

  document.getElementById("gorditaTitulo").innerText = nombreGordita(producto, guisos);

  // Tortilla
  const tortillas = document.getElementById("gorditaTortillas");
  tortillas.innerHTML = "";
  modsDeGrupo("tortilla").forEach(mod => {
    const elegido = (elegidos.tortilla || []).some(m => m.id === mod.id);
    tortillas.appendChild(botonModificador("tortilla", mod, elegido, textoConPrecio(mod)));
  });

  // Guisos elegidos: se quitan tocandolos, menos el ultimo.
  const contGuisos = document.getElementById("gorditaGuisos");
  contGuisos.innerHTML = "";
  guisos.forEach(mod => {
    const texto = guisos.length > grupoGuiso.minimo ? `${mod.nombre} ✕` : mod.nombre;
    contGuisos.appendChild(botonModificador("guiso", mod, true, texto));
  });

  // Combinar: los guisos que faltan, hasta el maximo del grupo.
  const lleno = grupoGuiso.maximo !== null && guisos.length >= grupoGuiso.maximo;
  document.getElementById("btnCombinar").disabled = lleno;
  document.getElementById("btnCombinar").innerText = lleno
    ? `Máximo ${grupoGuiso.maximo} guisos`
    : "+ Combinar";

  const contCombinar = document.getElementById("gorditaCombinar");
  contCombinar.innerHTML = "";
  guisosOrdenados()
    .filter(mod => !guisos.some(g => g.id === mod.id))
    .forEach(mod => contCombinar.appendChild(botonModificador("guiso", mod, false, mod.nombre)));

  // Extras
  const extras = modsDeGrupo("extra");
  const bloqueExtras = document.getElementById("gorditaExtrasBloque");
  const contExtras = document.getElementById("gorditaExtras");
  contExtras.innerHTML = "";

  if (!elegidos.extra || extras.length === 0) {
    bloqueExtras.classList.add("oculto");
  } else {
    bloqueExtras.classList.remove("oculto");
    extras.forEach(mod => {
      const elegido = elegidos.extra.some(m => m.id === mod.id);
      contExtras.appendChild(botonModificador("extra", mod, elegido, textoConPrecio(mod)));
    });
  }

  pintarDesglose();
}

function pintarDesglose() {
  const { producto, elegidos } = gordita;
  const { precio, renglones } = armarPrecioGordita(producto, elegidos);

  const lineas = [
    `<div><span>${producto.nombre}</span><span>$${Number(producto.precio_venta).toFixed(2)}</span></div>`
  ];

  renglones
    .filter(r => r.precio_delta !== 0)
    .forEach(r => {
      lineas.push(`<div><span>${r.nombre}</span><span>+$${r.precio_delta.toFixed(2)}</span></div>`);
    });

  const guisos = elegidos.guiso;
  if (guisos.length === 2 && !renglones.some(r => r.nombre === "Combinada")
      && Number(grupoMods("guiso").precio_combinada) > 0) {
    lineas.push(`<div><span>Pareja sin comisión</span><span>$0.00</span></div>`);
  }

  lineas.push(`<div class="gordita-total"><span>Total</span><span>$${precio.toFixed(2)}</span></div>`);

  document.getElementById("gorditaDesglose").innerHTML = lineas.join("");
}

// Texto corto de lo que lleva, para el carrito: "Harina +$1 · Combinada +$2".
// La tortilla siempre; los guisos ya van en el nombre, salvo el que cobra.
function detalleGordita(renglones, nota) {
  const esTortilla = r => modsDeGrupo("tortilla").some(m => m.id === r.modificador_id);

  const partes = renglones
    .filter(r => esTortilla(r) || r.precio_delta !== 0)
    .map(r => r.precio_delta !== 0 ? `${r.nombre} +$${r.precio_delta.toFixed(0)}` : r.nombre);

  if (nota) partes.push(`Nota: ${nota}`);
  return partes.join(" · ");
}

function agregarGordita() {
  const paquete = obtenerPaqueteActivo();

  if (!paquete || !gordita) return;

  const { producto, elegidos } = gordita;

  for (const clave of Object.keys(elegidos)) {
    const grupo = grupoMods(clave);
    if (grupo && elegidos[clave].length < grupo.minimo) {
      alert(`Elige ${grupo.nombre.toLowerCase()}`);
      return;
    }
  }

  const { precio, renglones } = armarPrecioGordita(producto, elegidos);
  const nota = document.getElementById("gorditaNota").value.trim();
  const nombre = nombreGordita(producto, elegidos.guiso);

  // La misma gordita con lo mismo suma cantidad en lugar de abrir otro renglon.
  const clave = JSON.stringify([renglones.map(r => [r.modificador_id, r.nombre, r.precio_delta]), nota]);
  const existente = paquete.items.find(item => item.claveGordita === clave);

  if (existente) {
    existente.cantidad += 1;
    existente.total = existente.cantidad * existente.precio_unitario;
  } else {
    paquete.items.push({
      id: `gordita_${Date.now()}`,
      producto_id: producto.id,
      nombre,
      detalle: detalleGordita(renglones, nota),
      claveGordita: clave,
      modificadores: renglones,
      notas: nota || null,
      cantidad: 1,
      precio_unitario: precio,
      total: precio,
      esRapido: false
    });
  }

  cerrarGordita();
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