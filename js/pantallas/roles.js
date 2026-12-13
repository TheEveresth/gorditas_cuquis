// Roles (plan 018): qué pantallas y acciones trae cada rol. Solo con el
// permiso `roles`. La base valida el nombre, que haya al menos un permiso, que
// no se desactive un rol con usuarios activos y que siempre quede alguien que
// administre usuarios y roles. Nada se borra: se desactiva.

const $ = id => document.getElementById(id);

let roles = [];
let permisos = [];        // catálogo: { clave, nombre, tipo, descripcion, orden }

// ---------- arranque ----------

if (!tienePermiso("roles")) {
  $("sinAcceso").innerHTML = ui.vacio(
    "Tu usuario no tiene acceso a Roles",
    "Pide a un administrador que revise tu rol.",
    "alerta"
  );
  $("sinAcceso").classList.remove("oculto");
} else {
  $("contenido").classList.remove("oculto");
  cargarTodo();
}

async function sesionVencida() {
  await ui.alerta("Tu sesión venció. Vuelve a entrar para seguir.", { titulo: "Sesión vencida", tono: "aviso" });
  cerrarSesion();
}

const normal = texto => String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// "Hay 1 usuario activo" / "Hay 3 usuarios activos".
const hayUsuarios = n => `Hay ${n} ${n === 1 ? "usuario activo" : "usuarios activos"}`;

// ---------- carga ----------

async function cargarTodo() {
  const [lista, catalogo] = await Promise.all([
    datos.adminListarRoles(empleado.token),
    permisos.length ? permisos : datos.permisos()
  ]);

  if (lista.sesionVencida) return sesionVencida();
  const error = lista.error || (!catalogo && "No se pudieron cargar los permisos");
  if (error) {
    $("listaRoles").innerHTML = ui.vacio("No se pudo cargar la lista", error, "alerta");
    return;
  }

  roles = lista.lista;
  permisos = catalogo;
  pintarRoles();
}

// ---------- lista ----------

// "Todos", o cuántas pantallas y cuántas acciones trae.
function resumenPermisos(r) {
  const tiene = new Set(r.permisos);
  if (permisos.every(p => tiene.has(p.clave))) return "Todos";
  const cuenta = tipo => permisos.filter(p => p.tipo === tipo && tiene.has(p.clave)).length;
  const pantallas = cuenta("pantalla");
  const acciones = cuenta("accion");
  return `${pantallas} ${pantallas === 1 ? "pantalla" : "pantallas"} · ${acciones} ${acciones === 1 ? "acción" : "acciones"}`;
}

// Los nombres, para el título al pasar el mouse.
const nombresDe = r => permisos.filter(p => r.permisos.includes(p.clave)).map(p => p.nombre).join(", ");

function pintarRoles() {
  const texto = normal($("buscarRol").value.trim());
  const estado = $("filtroEstado").value;

  const lista = roles.filter(r =>
    (estado === "todos" || (estado === "activos") === Boolean(r.activo))
    && (!texto || normal(r.nombre).includes(texto) || normal(r.descripcion).includes(texto))
  );

  const n = lista.length;
  $("conteoRoles").textContent = `${n} ${n === 1 ? "rol" : "roles"}`;

  if (!n) {
    $("listaRoles").innerHTML = ui.vacio("Sin roles", "Ninguno cumple con la búsqueda o el filtro.", "buscar");
    return;
  }

  $("listaRoles").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col">Rol</th>
            <th scope="col">Descripción</th>
            <th scope="col">Permisos</th>
            <th scope="col" class="num">Usuarios activos</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${lista.map(r => `
            <tr class="${r.activo ? "" : "catalogos-inactivo"}">
              <td>
                <strong>${ui.esc(r.nombre)}</strong>
                ${r.id === empleado.rol_sistema_id ? '<span class="insignia insignia-marca insignia-sin-punto">Tu rol</span>' : ""}
              </td>
              <td class="texto-tenue">${r.descripcion ? ui.esc(r.descripcion) : "—"}</td>
              <td title="${ui.esc(nombresDe(r))}">${resumenPermisos(r)}</td>
              <td class="num">${r.usuarios_activos}</td>
              <td><span class="insignia ${r.activo ? "insignia-exito" : ""}">${r.activo ? "Activo" : "Inactivo"}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${r.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn ${r.activo ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${r.id}">
                  ${r.activo ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

$("buscarRol").addEventListener("input", pintarRoles);
$("filtroEstado").addEventListener("change", pintarRoles);

$("listaRoles").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const r = roles.find(x => x.id === (b.dataset.editar || b.dataset.activar));
  if (!r) return;

  if (b.dataset.editar) return abrirRol(r);
  if (b.dataset.activar) ui.ocupado(b, () => cambiarActivo(r));
});

// ---------- activar o desactivar ----------

async function cambiarActivo(r) {
  const activar = !r.activo;

  // La base también lo revisa; aquí se dice antes de preguntar.
  if (!activar && r.usuarios_activos > 0) {
    await ui.alerta(
      `${hayUsuarios(r.usuarios_activos)} con el rol ${r.nombre}. ${r.usuarios_activos === 1 ? "Cámbialo de rol o desactívalo" : "Cámbialos de rol o desactívalos"} en Usuarios primero.`,
      { titulo: "No se puede desactivar", tono: "aviso" }
    );
    return;
  }

  const ok = await ui.confirmar(
    activar
      ? `${r.nombre} vuelve a aparecer para asignarlo en Usuarios.`
      : `${r.nombre} deja de aparecer para asignarlo en Usuarios. Sus permisos se conservan.`,
    {
      titulo: activar ? "¿Activar el rol?" : "¿Desactivar el rol?",
      aceptar: activar ? "Activar" : "Desactivar",
      peligro: !activar
    }
  );
  if (!ok) return;

  const resultado = await datos.adminGuardarRol(empleado.token, { ...r, activo: activar });

  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  ui.toast(`${r.nombre}: ${activar ? "activado" : "desactivado"}`, "exito");
  await cargarTodo();
}

// ---------- alta y cambio ----------

const fondoRol = $("modalRol");
const formRol = fondoRol.querySelector("form");
let cerrarRol = null;
let rolEditado = null;

fondoRol.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarRol && cerrarRol()));
$("btnNuevoRol").addEventListener("click", () => abrirRol(null));

function errorRol(texto, campo) {
  const el = $("rolError");
  el.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
  el.classList.toggle("oculto", !texto);
  formRol.querySelectorAll("[aria-invalid]").forEach(c => c.removeAttribute("aria-invalid"));
  if (campo) {
    campo.setAttribute("aria-invalid", "true");
    campo.focus();
  }
}

const marcados = () => [...$("rolPermisos").querySelectorAll("input:checked")].map(c => c.value);

function pintarAyuda() {
  const n = marcados().length;
  const base = `${n} de ${permisos.length} marcados.`;
  $("rolAyuda").textContent = rolEditado && rolEditado.usuarios_activos > 0
    ? `${base} ${hayUsuarios(rolEditado.usuarios_activos)} con este rol: el cambio aplica cuando vuelvan a entrar.`
    : base;
}

function pintarCasillas(elegidos) {
  const grupo = (tipo, titulo) => {
    const lista = permisos.filter(p => p.tipo === tipo);
    if (!lista.length) return "";
    return `
      <p class="permisos-subtitulo">${titulo}</p>
      ${lista.map(p => `
        <label class="permiso-opcion">
          <input type="checkbox" class="casilla" value="${p.clave}" ${elegidos.has(p.clave) ? "checked" : ""}>
          <span>${ui.esc(p.nombre)}${p.descripcion ? `<small class="texto-tenue">${ui.esc(p.descripcion)}</small>` : ""}</span>
        </label>`).join("")}`;
  };

  $("rolPermisos").innerHTML = grupo("pantalla", "Pantallas") + grupo("accion", "Acciones especiales");
  pintarAyuda();
}

$("rolPermisos").addEventListener("change", pintarAyuda);

function abrirRol(r) {
  rolEditado = r;
  $("rolTitulo").textContent = r ? `Editar rol ${r.nombre}` : "Nuevo rol";
  $("rolNombre").value = r ? r.nombre : "";
  $("rolDescripcion").value = r?.descripcion || "";
  pintarCasillas(new Set(r ? r.permisos : []));
  errorRol("");

  cerrarRol = ui.abrirModal(fondoRol, { foco: "#rolNombre" });
}

formRol.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarRol"), guardarRol);
});

async function guardarRol() {
  const nombre = $("rolNombre").value.trim().replace(/\s+/g, " ");
  const elegidos = marcados();

  if (!nombre) return errorRol("Escribe el nombre del rol.", $("rolNombre"));
  if (!elegidos.length) return errorRol("Marca al menos un permiso.", $("rolPermisos").querySelector("input"));

  const resultado = await datos.adminGuardarRol(empleado.token, {
    id: rolEditado ? rolEditado.id : null,
    nombre,
    descripcion: $("rolDescripcion").value.trim(),
    activo: rolEditado ? rolEditado.activo : true,
    permisos: elegidos
  });

  if (resultado.sesionVencida) {
    cerrarRol();
    return sesionVencida();
  }
  if (resultado.error) {
    const candado = /pueda administrar usuarios y roles/i.test(resultado.error);
    return errorRol(candado
      ? "No se guardó: nadie activo quedaría con los permisos Usuarios y Roles a la vez, y nadie podría volver a dárselos. Dáselos primero a otro usuario activo (por rol o como permisos extra)."
      : resultado.error);
  }

  cerrarRol();
  ui.toast(rolEditado ? `${nombre}: guardado` : `${nombre}: creado`, "exito");
  if (rolEditado && rolEditado.id === empleado.rol_sistema_id) {
    ui.toast("Tus cambios de permisos aplican cuando vuelvas a entrar.", "info");
  }
  await cargarTodo();
}
