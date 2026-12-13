// ============================================================
// ARMAZÓN DE LA APLICACIÓN (AppShell): barra lateral y barra superior
// ============================================================
// La navegación vive aquí una sola vez y no copiada en cada .html. La pantalla
// solo declara en su <body>:
//   data-pantalla="mesas"      cuál es (marca el enlace activo)
//   data-nav="compacta"        opcional: arranca con la barra plegada (POS)
// y trae el esqueleto .app-shell con #sidebar y #topbar (ver mesas.html).
//
// Solo se listan los módulos que existen. Los del ERP futuro (inventario,
// compras, reportes) se agregan aquí cuando tengan pantalla y permisos, no
// antes: .docs/REFACTOR_PROGRESS.md. Un enlace (y un grupo sin enlaces
// visibles) solo se pinta si el usuario tiene el permiso de esa pantalla
// (PANTALLAS en sesion.js, plan 018); esconderlo es solo orden: lo delicado
// lo rechaza la base de todos modos.
//
// Depende de `ui` y de `empleado`, `tienePermiso`, `PANTALLAS` y
// `cerrarSesion` (sesion.js): se carga después de sesion.js y antes del
// script de la pantalla.

(() => {
  const NAVEGACION = [
    { grupo: "General", enlaces: [
      { id: "dashboard", texto: "Panel", href: "dashboard.html", icono: "panel" }
    ]},
    { grupo: "Operaciones", enlaces: [
      { id: "tomar-orden", texto: "Nueva orden", href: "tomar-orden.html", icono: "orden" },
      { id: "mesas", texto: "Mesas", href: "mesas.html", icono: "mesa" },
      { id: "pedidos", texto: "Pedidos", href: "pedidos.html", icono: "pedidos" },
      { id: "historial", texto: "Historial", href: "historial.html", icono: "reloj" },
      { id: "caja", texto: "Caja", href: "caja.html", icono: "dinero" }
    ]},
    { grupo: "Administración", enlaces: [
      { id: "catalogos", texto: "Catálogos", href: "catalogos.html", icono: "etiqueta" },
      { id: "empleados", texto: "Empleados", href: "empleados.html", icono: "usuario" },
      { id: "usuarios", texto: "Usuarios", href: "usuarios.html", icono: "llave" },
      { id: "roles", texto: "Roles", href: "roles.html", icono: "escudo" }
    ]}
  ];

  // Pantallas que no están en el menú se marcan bajo su módulo.
  const MODULO_DE = {
    cuentas: "mesas",
    pos: localStorage.getItem("mesa") ? "mesas" : "pedidos"
  };

  const LLAVE_PLEGADA = "navPlegada";

  const body = document.body;
  const pantalla = body.dataset.pantalla || "";
  const activo = MODULO_DE[pantalla] || pantalla;
  const compacta = body.dataset.nav === "compacta";

  const sidebar = document.getElementById("sidebar");
  const topbar = document.getElementById("topbar");
  const fondo = document.getElementById("drawerFondo");

  if (!sidebar || !topbar || typeof empleado === "undefined" || !empleado || !accesoPermitido) return;

  // Viene de una pantalla sin permiso (sesion.js): se avisa aquí, ya en la permitida.
  const aviso = sessionStorage.getItem(LLAVE_AVISO);
  if (aviso) {
    sessionStorage.removeItem(LLAVE_AVISO);
    ui.toast(aviso, "aviso");
  }

  const permitido = id => {
    const p = PANTALLAS.find(x => x.id === id);
    return !p || tienePermiso(p.permiso);
  };

  // ---------- barra lateral ----------
  const visibles = NAVEGACION
    .map(g => ({ ...g, enlaces: g.enlaces.filter(e => permitido(e.id)) }))
    .filter(g => g.enlaces.length);

  const enlaces = visibles.map(g => `
    <div class="sidebar-grupo">${ui.esc(g.grupo)}</div>
    ${g.enlaces.map(e => `
      <a class="sidebar-enlace" href="${e.href}" title="${ui.esc(e.texto)}"
         ${e.id === activo ? 'aria-current="page"' : ""}>
        ${ui.icono(e.icono)}
        <span class="sidebar-texto">${ui.esc(e.texto)}</span>
      </a>`).join("")}
  `).join("");

  sidebar.innerHTML = `
    <a class="sidebar-marca" href="${primeraPantalla() || "index.html"}" title="Gorditas Cuquis — Inicio">
      <img class="sidebar-logo" src="img/logo.png" alt="Gorditas Cuquis">
      <img class="sidebar-monograma" src="img/logo-icono.png" alt="" aria-hidden="true">
    </a>
    <nav class="sidebar-nav" aria-label="Módulos">${enlaces}</nav>
    <div class="sidebar-pie">
      <div class="sidebar-empleado">
        <span class="sidebar-avatar" aria-hidden="true">${ui.esc(ui.iniciales(empleado.nombre))}</span>
        <span class="sidebar-empleado-datos">
          <strong>${ui.esc(empleado.nombre)}</strong>
          <span>Empleado ${ui.esc(empleado.numero_empleado || "")}</span>
        </span>
      </div>
      <button type="button" class="sidebar-enlace sidebar-salir" id="btnSalir" title="Cerrar sesión">
        ${ui.icono("salir")}
        <span class="sidebar-texto">Cerrar sesión</span>
      </button>
    </div>`;

  document.getElementById("btnSalir").addEventListener("click", cerrarSesion);

  // ---------- barra superior ----------
  const btnMenu = document.createElement("button");
  btnMenu.type = "button";
  btnMenu.className = "btn btn-fantasma btn-icono";
  btnMenu.setAttribute("aria-label", "Mostrar u ocultar la navegación");
  btnMenu.setAttribute("aria-controls", "sidebar");
  btnMenu.innerHTML = ui.icono("menu");
  topbar.prepend(btnMenu);

  const chip = document.createElement("div");
  chip.className = "topbar-empleado";
  chip.innerHTML = `${ui.icono("usuario", "icono-sm")}<span>${ui.esc(empleado.nombre)}</span>`;
  topbar.appendChild(chip);

  // ---------- plegar / cajón ----------
  const esCajon = () => window.matchMedia("(max-width: 860px)").matches;

  const plegadaGuardada = localStorage.getItem(LLAVE_PLEGADA) === "1";
  body.classList.toggle("nav-plegada", compacta || plegadaGuardada);

  function cerrarCajon() {
    body.classList.remove("drawer-abierto");
    btnMenu.setAttribute("aria-expanded", "false");
  }

  btnMenu.addEventListener("click", () => {
    if (esCajon()) {
      const abierto = body.classList.toggle("drawer-abierto");
      btnMenu.setAttribute("aria-expanded", String(abierto));
      if (abierto) sidebar.querySelector("a, button").focus();
      return;
    }

    const plegada = body.classList.toggle("nav-plegada");
    // En el POS se pliega por pantalla; fuera de él se recuerda la preferencia.
    if (!compacta) localStorage.setItem(LLAVE_PLEGADA, plegada ? "1" : "0");
  });

  if (fondo) fondo.addEventListener("click", cerrarCajon);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && body.classList.contains("drawer-abierto")) cerrarCajon();
  });
})();
