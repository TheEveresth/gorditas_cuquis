// ============================================================
// CATÁLOGO DE PRODUCTOS DEL PUNTO DE VENTA
// ============================================================
// Buscador, filtros por categoría y rejilla de productos. Lo comparten la
// captura (tomar-orden) y el cobro (pos): antes cada pantalla tenía su copia.
// También trae el diálogo de "Producto rápido".
//
// No guarda nada ni sabe de paquetes: avisa a la pantalla qué se eligió y la
// pantalla decide a dónde va.
//
// Uso:
//   const cat = catalogoProductos.montar(document.getElementById("catalogo"), {
//     alProducto: producto => ...,      // producto normal, precio de lista
//     alGordita: armada => ...,         // gordita configurada (gordita.js)
//     puedeAgregar: () => true          // opcional: p. ej. hay paquete activo
//   });
//   await cat.cargar();
//
//   catalogoProductos.productoRapido(({ nombre, precio }) => ...);
//
// Depende de `ui`, `datos` y `gorditas`.

const catalogoProductos = (() => {

  function montar(raiz, { alProducto, alGordita, puedeAgregar }) {
    let productos = [];
    let categorias = [];
    let categoriaActual = "todos";
    // Subcategoría elegida dentro de la categoría actual ("todas" = sin filtro).
    // Una subcategoría es una categoría con `padre_id` (plan 015).
    let subcategoriaActual = "todas";
    let busqueda = "";

    raiz.classList.add("catalogo");
    raiz.innerHTML = `
      <div class="catalogo-filtros">
        <label class="buscador">
          <span class="sr-only">Buscar producto</span>
          ${ui.icono("buscar")}
          <input type="search" class="entrada" placeholder="Buscar producto o guiso…" autocomplete="off">
        </label>
        <div class="chips" role="toolbar" aria-label="Categorías"></div>
        <div class="chips chips-sub oculto" role="toolbar" aria-label="Subcategorías"></div>
      </div>
      <div class="catalogo-rejilla" aria-live="polite">${ui.cargando("Cargando productos…")}</div>`;

    const inputBuscar = raiz.querySelector("input");
    const barraCategorias = raiz.querySelector(".chips");
    const barraSub = raiz.querySelector(".chips-sub");
    const rejilla = raiz.querySelector(".catalogo-rejilla");

    inputBuscar.addEventListener("input", () => {
      busqueda = inputBuscar.value.trim().toLowerCase();
      pintarProductos();
    });

    // Escape limpia la búsqueda sin salir del campo.
    inputBuscar.addEventListener("keydown", e => {
      if (e.key === "Escape" && inputBuscar.value) {
        e.stopPropagation();
        inputBuscar.value = "";
        busqueda = "";
        pintarProductos();
      }
    });

    function nombreCategoria(id) {
      return categorias.find(c => c.id === id)?.nombre || "";
    }

    const principales = () => categorias.filter(c => !c.padre_id);
    const hijas = id => categorias.filter(c => c.padre_id === id);

    // ¿El producto entra en lo elegido? Una categoría principal incluye a sus
    // subcategorías; una subcategoría solo a sí misma.
    function enFiltro(producto) {
      if (categoriaActual === "todos") return true;
      if (subcategoriaActual !== "todas") return producto.categoria_id === subcategoriaActual;
      return producto.categoria_id === categoriaActual
        || hijas(categoriaActual).some(c => c.id === producto.categoria_id);
    }

    function permitido() {
      return !puedeAgregar || puedeAgregar();
    }

    // ---------- tarjetas ----------

    // Una tarjeta por producto normal: un toque lo agrega.
    function tarjetaProducto(producto) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "producto";
      btn.innerHTML = `
        <span class="producto-nombre">${ui.esc(producto.nombre)}</span>
        <span class="producto-pie">
          <span class="producto-precio">${ui.dinero(producto.precio_venta)}</span>
          <span class="producto-accion">${ui.icono("mas", "icono-sm")}Agregar</span>
        </span>`;
      btn.setAttribute("aria-label", `Agregar ${producto.nombre}, ${ui.dinero(producto.precio_venta)}`);
      btn.addEventListener("click", () => {
        if (permitido()) alProducto(producto);
      });
      return btn;
    }

    // La gordita: una tarjeta por guiso. Tocarla abre el configurador; el botón
    // "+ Maíz" agrega la estándar (la primera tortilla, sin extras) sin abrirlo.
    function tarjetaGordita(producto, guiso) {
      const nombre = gorditas.nombre(producto, [guiso]);
      const precio = gorditas.precioInicial(producto, guiso);

      const envoltura = document.createElement("div");
      envoltura.className = "producto-envoltura";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "producto producto-gordita";
      // En la tarjeta solo el guiso; el nombre completo queda para el lector de pantalla.
      btn.innerHTML = `
        <span class="producto-nombre">${ui.esc(guiso.nombre)}</span>
        <span class="producto-pie">
          <span class="producto-precio">${ui.dinero(precio)}</span>
        </span>`;
      btn.title = nombre;
      btn.setAttribute("aria-label", `Configurar ${nombre}, desde ${ui.dinero(precio)}`);
      btn.addEventListener("click", () => {
        if (!permitido()) return;
        gorditas.abrir(producto, guiso, {
          alAgregar: alGordita,
          categoria: nombreCategoria(producto.categoria_id)
        });
      });

      const rapido = document.createElement("button");
      rapido.type = "button";
      rapido.className = "producto-rapido";
      rapido.title = "Agregar sin abrir el configurador: tortilla base, sin extras ni nota";
      rapido.setAttribute("aria-label", `Agregar ${nombre} estándar, sin configurar`);
      const tortilla = gorditas.tortillaEstandar();
      rapido.innerHTML = `${ui.icono("mas")}<span>${ui.esc(tortilla || "Rápida")}</span>`;
      rapido.addEventListener("click", () => {
        if (permitido()) alGordita(gorditas.estandar(producto, guiso));
      });

      envoltura.append(btn, rapido);
      return envoltura;
    }

    // ---------- pintar ----------

    function chip(barra, texto, activo, alElegir) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.innerText = texto;
      btn.setAttribute("aria-pressed", String(activo));
      btn.addEventListener("click", () => {
        alElegir();
        pintarCategorias();
        pintarProductos();
      });
      barra.appendChild(btn);
    }

    function pintarCategorias() {
      barraCategorias.innerHTML = "";
      barraSub.innerHTML = "";

      const elegir = id => () => { categoriaActual = id; subcategoriaActual = "todas"; };

      chip(barraCategorias, "Todos", categoriaActual === "todos", elegir("todos"));
      principales().forEach(cat => chip(barraCategorias, cat.nombre, categoriaActual === cat.id, elegir(cat.id)));

      // Segunda fila solo si la categoría elegida tiene subcategorías.
      const subs = categoriaActual === "todos" ? [] : hijas(categoriaActual);
      barraSub.classList.toggle("oculto", subs.length === 0);
      if (subs.length === 0) return;

      chip(barraSub, "Todas", subcategoriaActual === "todas", () => { subcategoriaActual = "todas"; });
      subs.forEach(sub => chip(barraSub, sub.nombre, subcategoriaActual === sub.id, () => { subcategoriaActual = sub.id; }));
    }

    function pintarProductos() {
      rejilla.innerHTML = "";

      // Al buscar se busca en todo el catálogo, no solo en la categoría.
      const enCategoria = productos.filter(p => busqueda || enFiltro(p));

      let total = 0;

      enCategoria.forEach(producto => {
        if (gorditas.llevaGuisos(producto)) {
          // Sin catálogo de guisos no se pinta: no se cobra a ciegas.
          if (!gorditas.listo()) return;

          gorditas.guisos().forEach(guiso => {
            const nombre = gorditas.nombre(producto, [guiso]).toLowerCase();
            if (busqueda && !nombre.includes(busqueda)) return;
            rejilla.appendChild(tarjetaGordita(producto, guiso));
            total++;
          });
          return;
        }

        if (busqueda && !producto.nombre.toLowerCase().includes(busqueda)) return;
        rejilla.appendChild(tarjetaProducto(producto));
        total++;
      });

      if (total === 0) {
        rejilla.innerHTML = busqueda
          ? ui.vacio("Sin resultados", `No hay productos que coincidan con "${inputBuscar.value.trim()}".`, "buscar")
          : ui.vacio("Sin productos", "Esta categoría no tiene productos activos.", "paquete");
      }
    }

    // ---------- carga ----------

    async function cargar() {
      const [cats, prods] = await Promise.all([
        datos.categoriasActivas(),
        datos.productosActivos(),
        gorditas.cargar()
      ]);

      if (!prods) {
        rejilla.innerHTML = ui.vacio("No se pudo cargar el catálogo", "Revisa la conexión y recarga la página.", "alerta");
        return false;
      }

      categorias = cats || [];
      productos = prods;

      // Gorditas abre primero: es lo que más se vende.
      const gordita = productos.find(p => gorditas.llevaGuisos(p) && p.categoria_id);
      if (gordita && categorias.some(c => c.id === gordita.categoria_id)) {
        categoriaActual = gordita.categoria_id;
      }

      pintarCategorias();
      pintarProductos();
      return true;
    }

    return {
      cargar,
      producto: id => productos.find(p => p.id === id),
      enfocarBusqueda: () => inputBuscar.focus()
    };
  }

  // ----------------------------------------------------------
  // PRODUCTO RÁPIDO: algo que no está en el catálogo, con precio a mano
  // ----------------------------------------------------------

  function montarProductoRapido() {
    if (document.getElementById("modalProductoRapido")) return;

    document.body.insertAdjacentHTML("beforeend", `
      <div id="modalProductoRapido" class="modal-fondo oculto">
        <form class="dialogo" role="dialog" aria-modal="true" aria-labelledby="prTitulo" novalidate>
          <header class="dialogo-cabecera">
            <div>
              <h2 id="prTitulo">Producto rápido</h2>
              <p>Para algo que todavía no está en el catálogo.</p>
            </div>
            <button type="button" class="btn btn-fantasma btn-icono" data-cerrar aria-label="Cerrar">${ui.icono("cerrar")}</button>
          </header>
          <div class="dialogo-cuerpo">
            <div class="campo">
              <label class="campo-etiqueta" for="productoRapidoNombre">Nombre <span class="requerido">*</span></label>
              <input type="text" id="productoRapidoNombre" class="entrada" placeholder="Ej. Extra salsa" autocomplete="off">
            </div>
            <div class="campo">
              <label class="campo-etiqueta" for="productoRapidoPrecio">Precio <span class="requerido">*</span></label>
              <input type="number" id="productoRapidoPrecio" class="entrada" placeholder="0.00" min="0" step="0.50" inputmode="decimal">
            </div>
            <p class="campo-error oculto" id="productoRapidoError" role="alert"></p>
          </div>
          <footer class="dialogo-pie">
            <button type="button" class="btn btn-secundario" data-cerrar>Cancelar</button>
            <button type="submit" class="btn btn-primario">Agregar</button>
          </footer>
        </form>
      </div>`);
  }

  // `alAgregar({ nombre, precio })` puede ser async; el diálogo se cierra
  // solo si devuelve algo distinto de false.
  function productoRapido(alAgregar) {
    montarProductoRapido();

    const fondo = document.getElementById("modalProductoRapido");
    const form = fondo.querySelector("form");
    const inputNombre = document.getElementById("productoRapidoNombre");
    const inputPrecio = document.getElementById("productoRapidoPrecio");
    const error = document.getElementById("productoRapidoError");
    const btnAgregar = form.querySelector('[type="submit"]');

    inputNombre.value = "";
    inputPrecio.value = "";
    error.classList.add("oculto");

    const cerrar = ui.abrirModal(fondo, { foco: "#productoRapidoNombre" });

    const mostrarError = (texto, campo) => {
      error.innerHTML = `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>`;
      error.classList.remove("oculto");
      campo.focus();
    };

    fondo.querySelectorAll("[data-cerrar]").forEach(b => { b.onclick = cerrar; });

    form.onsubmit = e => {
      e.preventDefault();

      ui.ocupado(btnAgregar, async () => {
        const nombre = inputNombre.value.trim();
        const precio = Number(inputPrecio.value);

        if (!nombre) {
          mostrarError("Escribe el nombre del producto.", inputNombre);
          return;
        }

        if (!precio || precio <= 0) {
          mostrarError("Ingresa un precio válido.", inputPrecio);
          return;
        }

        const resultado = await alAgregar({ nombre, precio });
        if (resultado !== false) cerrar();
      });
    };
  }

  return { montar, productoRapido };

})();
