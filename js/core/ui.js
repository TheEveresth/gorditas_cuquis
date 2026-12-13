// ============================================================
// UI COMPARTIDA (Design System, parte JavaScript)
// ============================================================
// Piezas de interfaz que no saben nada del negocio ni de la base: iconos,
// formato de dinero y hora, escape de texto, notificaciones, diálogos y el
// candado contra el doble clic. Las usan todas las pantallas.
//
// Se carga después de conexion.js y antes de datos.js (datos.js avisa los
// errores con ui.toast). Define el global `ui`.

const ui = (() => {

  // ----------------------------------------------------------
  // ICONOS: trazo de 24x24, estilo Lucide (ISC), dibujados aquí para no
  // depender de un CDN más. Uso: ui.icono("buscar")
  // ----------------------------------------------------------
  const TRAZOS = {
    panel: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    orden: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    mesa: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    pedidos: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    bolsa: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    plegar: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    mas: '<path d="M5 12h14M12 5v14"/>',
    menos: '<path d="M5 12h14"/>',
    borrar: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
    cerrar: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    imprimir: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    atras: '<path d="m15 18-6-6 6-6"/>',
    adelante: '<path d="m9 18 6-6-6-6"/>',
    editar: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    reloj: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    paquete: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
    nota: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    dinero: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    tarjeta: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    transferencia: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    telefono: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
    rayo: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    tendencia: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    fuego: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.4 1.8 1.6 2.8 2.5 2.8Z"/>',
    campana: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    recargar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    copia: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
    llave: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    etiqueta: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7.5" cy="7.5" r="1"/>'
  };

  function icono(nombre, clase = "") {
    const trazo = TRAZOS[nombre] || TRAZOS.info;
    return `<svg class="icono ${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${trazo}</svg>`;
  }

  // Los .html marcan con data-icono="nombre" dónde va un icono; se pintan al
  // cargar (los scripts van al final del <body>, el DOM ya existe).
  function pintarIconos(raiz = document) {
    raiz.querySelectorAll("[data-icono]").forEach(el => {
      el.insertAdjacentHTML("afterbegin", icono(el.dataset.icono));
      el.removeAttribute("data-icono");
    });
  }

  // ----------------------------------------------------------
  // FORMATO
  // ----------------------------------------------------------

  // Todo texto que venga de la base o del usuario pasa por aquí antes de ir a
  // innerHTML: un nombre de cliente con "<" no debe romper la pantalla.
  function esc(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const formatoDinero = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  // "$1,234.50". Siempre dos decimales, como el .toFixed(2) de antes.
  function dinero(monto) {
    return `$${formatoDinero.format(Number(monto) || 0)}`;
  }

  function hora(fecha) {
    if (!fecha) return "";
    return new Date(fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  }

  // "hace 12 min". Para la cola de pedidos.
  function hace(fecha) {
    if (!fecha) return "";
    const minutos = Math.max(0, Math.round((Date.now() - new Date(fecha).getTime()) / 60000));
    if (minutos < 1) return "ahora";
    if (minutos < 60) return `hace ${minutos} min`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `hace ${horas} h ${minutos % 60} min`;
    const dias = Math.floor(horas / 24);
    return `hace ${dias} día${dias === 1 ? "" : "s"}`;
  }

  // Número de orden que ve la gente. Con la orden completa usa `folio`, el
  // consecutivo de la base (plan 015); con solo el uuid, o si la consulta no
  // trajo `folio`, sus primeros 6 caracteres.
  function folio(orden) {
    if (orden && typeof orden === "object") {
      return orden.folio != null ? String(orden.folio) : folio(orden.id);
    }
    return String(orden || "").replace(/-/g, "").slice(0, 6).toUpperCase();
  }

  function iniciales(nombre) {
    return String(nombre || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(p => p[0].toUpperCase())
      .join("");
  }

  // ----------------------------------------------------------
  // ESTADOS (cadenas de HTML para pintar dentro de un contenedor)
  // ----------------------------------------------------------

  function vacio(titulo, detalle = "", nombreIcono = "info") {
    return `
      <div class="estado-vacio">
        ${icono(nombreIcono)}
        <strong>${esc(titulo)}</strong>
        ${detalle ? `<span>${esc(detalle)}</span>` : ""}
      </div>`;
  }

  function cargando(texto = "Cargando…") {
    return `<div class="estado-cargando" role="status">${esc(texto)}</div>`;
  }

  // ----------------------------------------------------------
  // NOTIFICACIONES
  // ----------------------------------------------------------

  function contenedorToasts() {
    let cont = document.getElementById("toasts");
    if (!cont) {
      cont = document.createElement("div");
      cont.id = "toasts";
      cont.className = "toasts";
      document.body.appendChild(cont);
    }
    return cont;
  }

  const ICONO_TOAST = { exito: "check", error: "alerta", aviso: "alerta", info: "info" };

  // tipo: "exito" | "error" | "aviso" | "info". Los errores duran más y se
  // anuncian con role="alert".
  function toast(mensaje, tipo = "info", duracion) {
    const ms = duracion || (tipo === "error" ? 7000 : 3500);
    const el = document.createElement("div");
    el.className = `toast toast-${tipo}`;
    el.setAttribute("role", tipo === "error" ? "alert" : "status");
    el.innerHTML = `
      ${icono(ICONO_TOAST[tipo] || "info")}
      <span class="toast-texto">${esc(mensaje)}</span>
      <button type="button" aria-label="Cerrar aviso">${icono("cerrar", "icono-sm")}</button>`;

    const quitar = () => el.remove();
    el.querySelector("button").addEventListener("click", quitar);
    contenedorToasts().appendChild(el);
    setTimeout(quitar, ms);
  }

  // ----------------------------------------------------------
  // FOCO DENTRO DE UN DIÁLOGO
  // ----------------------------------------------------------

  const ENFOCABLES = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  // Encierra el foco en `fondo` mientras esté abierto. `alEscape` se llama con
  // la tecla Escape. Devuelve la función que suelta el foco y lo regresa a
  // donde estaba antes de abrir.
  function atraparFoco(fondo, alEscape) {
    const previo = document.activeElement;

    function teclado(e) {
      if (e.key === "Escape" && alEscape) {
        e.preventDefault();
        alEscape();
        return;
      }

      if (e.key !== "Tab") return;

      const lista = [...fondo.querySelectorAll(ENFOCABLES)]
        .filter(el => el.offsetParent !== null);
      if (lista.length === 0) return;

      const primero = lista[0];
      const ultimo = lista[lista.length - 1];

      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }

    fondo.addEventListener("keydown", teclado);

    return () => {
      fondo.removeEventListener("keydown", teclado);
      if (previo && typeof previo.focus === "function" && document.contains(previo)) {
        previo.focus();
      }
    };
  }

  // Abre un diálogo que ya está en el HTML (.modal-fondo con la clase
  // "oculto"). Devuelve la función que lo cierra.
  function abrirModal(fondo, { alCerrar, foco } = {}) {
    fondo.classList.remove("oculto");
    let soltar = null;

    const cerrar = () => {
      fondo.classList.add("oculto");
      fondo.removeEventListener("mousedown", fuera);
      if (soltar) soltar();
      if (alCerrar) alCerrar();
    };

    function fuera(e) {
      if (e.target === fondo) cerrar();
    }

    soltar = atraparFoco(fondo, cerrar);
    fondo.addEventListener("mousedown", fuera);

    const destino = foco ? fondo.querySelector(foco) : fondo.querySelector(ENFOCABLES);
    if (destino) setTimeout(() => destino.focus(), 0);

    return cerrar;
  }

  // ----------------------------------------------------------
  // DIÁLOGOS GENERADOS (confirmar, alerta, elegir)
  // ----------------------------------------------------------

  // acciones: [{ texto, valor, clase, icono }]. La última es la principal y
  // recibe el foco. Escape o clic fuera devuelven `null`.
  // `cerrable`: una X arriba a la derecha en lugar de un botón "Cerrar" en el pie,
  // para diálogos con varias acciones (el pie no alcanza en pantallas angostas).
  function dialogo({ titulo, mensaje = "", html = "", tono = "info", acciones, nombreIcono, cerrable = false }) {
    return new Promise(resolver => {
      const fondo = document.createElement("div");
      fondo.className = "modal-fondo";

      const idTitulo = `dlg-${Date.now()}`;
      const iconoTono = nombreIcono || { peligro: "alerta", exito: "check", aviso: "alerta", info: "info" }[tono];

      fondo.innerHTML = `
        <div class="dialogo ${cerrable ? "dialogo-cerrable" : ""}" role="${tono === "peligro" ? "alertdialog" : "dialog"}" aria-modal="true" aria-labelledby="${idTitulo}">
          ${cerrable ? `<button type="button" class="btn btn-fantasma btn-icono dialogo-cerrar" aria-label="Cerrar">${icono("cerrar")}</button>` : ""}
          <div class="dialogo-cuerpo">
            <div class="dialogo-mensaje">
              <div class="dialogo-icono ${tono}">${icono(iconoTono)}</div>
              <div>
                <h2 id="${idTitulo}">${esc(titulo)}</h2>
                ${mensaje ? `<p>${esc(mensaje)}</p>` : ""}
                ${html}
              </div>
            </div>
          </div>
          <div class="dialogo-pie"></div>
        </div>`;

      const pie = fondo.querySelector(".dialogo-pie");
      let soltar = null;

      const terminar = valor => {
        fondo.remove();
        if (soltar) soltar();
        resolver(valor);
      };

      acciones.forEach(a => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn ${a.clase || "btn-secundario"}`;
        btn.innerHTML = `${a.icono ? icono(a.icono) : ""}<span>${esc(a.texto)}</span>`;
        btn.addEventListener("click", () => terminar(a.valor));
        pie.appendChild(btn);
      });

      fondo.querySelector(".dialogo-cerrar")?.addEventListener("click", () => terminar(null));

      fondo.addEventListener("mousedown", e => {
        if (e.target === fondo) terminar(null);
      });

      document.body.appendChild(fondo);
      soltar = atraparFoco(fondo, () => terminar(null));
      pie.lastElementChild.focus();
    });
  }

  // Devuelve true o false. `peligro` pinta el botón de rojo.
  async function confirmar(mensaje, { titulo = "¿Confirmas?", aceptar = "Aceptar", cancelar = "Cancelar", peligro = false } = {}) {
    const valor = await dialogo({
      titulo,
      mensaje,
      tono: peligro ? "peligro" : "info",
      acciones: [
        { texto: cancelar, valor: false, clase: "btn-secundario" },
        { texto: aceptar, valor: true, clase: peligro ? "btn-peligro" : "btn-primario" }
      ]
    });
    return valor === true;
  }

  // Aviso que hay que leer antes de seguir (por ejemplo, antes de cambiar de
  // pantalla, cuando un toast se perdería).
  function alerta(mensaje, { titulo = "Aviso", tono = "info", aceptar = "Entendido" } = {}) {
    return dialogo({
      titulo,
      mensaje,
      tono,
      acciones: [{ texto: aceptar, valor: true, clase: "btn-primario" }]
    });
  }

  // ----------------------------------------------------------
  // CANDADO CONTRA EL DOBLE CLIC
  // ----------------------------------------------------------

  // Corre `fn` con el botón deshabilitado y su spinner. Si ya está corriendo,
  // no la vuelve a lanzar: evita órdenes o cobros duplicados por doble clic.
  async function ocupado(boton, fn) {
    if (boton && boton.dataset.ocupado === "1") return undefined;

    if (boton) {
      boton.dataset.ocupado = "1";
      boton.disabled = true;
      boton.classList.add("cargando");
      boton.setAttribute("aria-busy", "true");
    }

    try {
      return await fn();
    } finally {
      if (boton) {
        delete boton.dataset.ocupado;
        boton.disabled = false;
        boton.classList.remove("cargando");
        boton.removeAttribute("aria-busy");
      }
    }
  }

  pintarIconos();

  return {
    icono,
    pintarIconos,
    esc,
    dinero,
    hora,
    hace,
    folio,
    iniciales,
    vacio,
    cargando,
    toast,
    atraparFoco,
    abrirModal,
    dialogo,
    confirmar,
    alerta,
    ocupado
  };

})();
