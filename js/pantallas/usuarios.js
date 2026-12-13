// Usuarios (plan 018): quién del personal entra al sistema, con qué rol y qué
// permisos extra. Solo con el permiso `usuarios`. Se entra con el número de
// empleado (los nombres se repiten). La base revisa el token y no deja quedar
// sin nadie que administre usuarios y roles; nada se borra: se desactiva.

const $ = id => document.getElementById(id);

let usuarios = [];
let roles = [];
let permisos = [];        // catálogo: { clave, nombre, tipo, orden }
let sinUsuario = [];      // personal activo que todavía no entra al sistema

const CLAVE_MIN = 4;

// ---------- arranque ----------

if (!tienePermiso("usuarios")) {
  $("sinAcceso").innerHTML = ui.vacio(
    "Tu usuario no tiene acceso a Usuarios",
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
const nombrePermiso = clave => permisos.find(p => p.clave === clave)?.nombre || clave;
const rolPorId = id => roles.find(r => r.id === id);

// ---------- carga ----------

async function cargarTodo() {
  const [lista, listaRoles, catalogo] = await Promise.all([
    datos.adminListarUsuarios(empleado.token),
    datos.adminListarRoles(empleado.token),
    permisos.length ? permisos : datos.permisos()
  ]);

  if (lista.sesionVencida || listaRoles.sesionVencida) return sesionVencida();
  const error = lista.error || listaRoles.error || (!catalogo && "No se pudieron cargar los permisos");
  if (error) {
    $("listaUsuarios").innerHTML = ui.vacio("No se pudo cargar la lista", error, "alerta");
    return;
  }

  usuarios = lista.lista;
  roles = listaRoles.lista;
  permisos = catalogo;
  pintarUsuarios();
}

// ---------- lista ----------

// Activo de verdad: el usuario, su empleado y su rol. Si falla alguno, no entra.
function estadoUsuario(u) {
  if (!u.activo) return { texto: "Inactivo", clase: "" };
  if (!u.empleado_activo) return { texto: "Empleado inactivo", clase: "insignia-aviso" };
  if (!rolPorId(u.rol_id)?.activo) return { texto: "Rol inactivo", clase: "insignia-aviso" };
  return { texto: "Activo", clase: "insignia-exito" };
}

function pintarUsuarios() {
  const texto = normal($("buscarUsuario").value.trim());
  const estado = $("filtroEstado").value;

  const lista = usuarios.filter(u =>
    (estado === "todos" || (estado === "activos") === Boolean(u.activo))
    && (!texto || normal(u.nombre).includes(texto) || String(u.numero_empleado).includes(texto))
  );

  const n = lista.length;
  $("conteoUsuarios").textContent = `${n} ${n === 1 ? "usuario" : "usuarios"}`;

  if (!n) {
    $("listaUsuarios").innerHTML = ui.vacio("Sin usuarios", "Ninguno cumple con la búsqueda o el filtro.", "buscar");
    return;
  }

  $("listaUsuarios").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Nombre</th>
            <th scope="col">Rol</th>
            <th scope="col">Permisos extra</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${lista.map(u => {
            const est = estadoUsuario(u);
            return `
            <tr class="${u.activo ? "" : "catalogos-inactivo"}">
              <td><strong>${ui.esc(u.numero_empleado)}</strong></td>
              <td>
                ${ui.esc(u.nombre)}
                ${u.empleado_id === empleado.id ? '<span class="insignia insignia-marca insignia-sin-punto">Tú</span>' : ""}
              </td>
              <td>${ui.esc(u.rol)}</td>
              <td class="texto-tenue usuarios-extras">${u.permisos_extra.length ? u.permisos_extra.map(c => ui.esc(nombrePermiso(c))).join(", ") : "—"}</td>
              <td><span class="insignia ${est.clase}">${est.texto}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${u.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn btn-secundario btn-sm" data-clave="${u.id}">Contraseña</button>
                <button type="button" class="btn ${u.activo ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${u.id}">
                  ${u.activo ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

$("buscarUsuario").addEventListener("input", pintarUsuarios);
$("filtroEstado").addEventListener("change", pintarUsuarios);

$("listaUsuarios").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const u = usuarios.find(x => x.id === (b.dataset.editar || b.dataset.clave || b.dataset.activar));
  if (!u) return;

  if (b.dataset.editar) return abrirUsuario(u);
  if (b.dataset.clave) return abrirClave(u);
  if (b.dataset.activar) ui.ocupado(b, () => cambiarActivo(u));
});

function errorEnDialogo(form, idError, texto, campo) {
  const el = $(idError);
  el.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
  el.classList.toggle("oculto", !texto);
  form.querySelectorAll("[aria-invalid]").forEach(c => c.removeAttribute("aria-invalid"));
  if (campo) {
    campo.setAttribute("aria-invalid", "true");
    campo.focus();
  }
}

// ---------- activar o desactivar ----------

async function cambiarActivo(u) {
  const activar = !u.activo;

  const ok = await ui.confirmar(
    activar
      ? `${u.nombre} (${u.numero_empleado}) vuelve a poder entrar al sistema con su número y su contraseña.`
      : `${u.nombre} (${u.numero_empleado}) ya no podrá entrar al sistema y, si tiene la sesión abierta, deja de servirle. Sigue en el personal.`,
    {
      titulo: activar ? "¿Activar al usuario?" : "¿Desactivar al usuario?",
      aceptar: activar ? "Activar" : "Desactivar",
      peligro: !activar
    }
  );
  if (!ok) return;

  // permisos_extra nulo: los extras no cambian.
  const resultado = await datos.adminGuardarUsuario(empleado.token, {
    id: u.id, rol_id: u.rol_id, activo: activar, permisos_extra: null
  });

  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  ui.toast(`${u.nombre}: ${activar ? "activado" : "desactivado"}`, "exito");
  await cargarTodo();
}

// ---------- alta y cambio ----------

const fondoUsr = $("modalUsuario");
const formUsr = fondoUsr.querySelector("form");
let cerrarUsr = null;
let usuarioEditado = null;

fondoUsr.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarUsr && cerrarUsr()));
$("btnNuevoUsuario").addEventListener("click", () => ui.ocupado($("btnNuevoUsuario"), () => abrirUsuario(null)));

const errorUsuario = (texto, campo) => errorEnDialogo(formUsr, "usrError", texto, campo);

// Extras elegidos en el diálogo. Se guardan aparte de las casillas: si se
// cambia a un rol que ya trae un permiso, su casilla desaparece, pero al
// volver a otro rol sigue marcada.
let extrasElegidos = new Set();

// Casillas de los permisos que el rol elegido no trae, marcando los extras elegidos.
function pintarExtras() {
  const marcados = extrasElegidos;
  const rol = rolPorId($("usrRol").value);
  const delRol = new Set(rol ? rol.permisos : []);
  const disponibles = permisos.filter(p => !delRol.has(p.clave));

  $("usrRolAyuda").textContent = rol
    ? `Trae: ${permisos.filter(p => delRol.has(p.clave)).map(p => p.nombre).join(", ") || "ningún permiso"}.`
    : "";

  if (!disponibles.length) {
    $("usrExtras").innerHTML = '<p class="texto-sm texto-tenue">El rol ya trae todos los permisos.</p>';
    return;
  }

  const grupo = (tipo, titulo) => {
    const lista = disponibles.filter(p => p.tipo === tipo);
    if (!lista.length) return "";
    return `
      <p class="permisos-subtitulo">${titulo}</p>
      ${lista.map(p => `
        <label class="permiso-opcion">
          <input type="checkbox" class="casilla" value="${p.clave}" ${marcados.has(p.clave) ? "checked" : ""}>
          <span>${ui.esc(p.nombre)}${p.descripcion ? `<small class="texto-tenue">${ui.esc(p.descripcion)}</small>` : ""}</span>
        </label>`).join("")}`;
  };

  $("usrExtras").innerHTML = grupo("pantalla", "Pantallas") + grupo("accion", "Acciones especiales");
}

$("usrExtras").addEventListener("change", e => {
  if (!e.target.matches("input[type=checkbox]")) return;
  extrasElegidos[e.target.checked ? "add" : "delete"](e.target.value);
});

$("usrRol").addEventListener("change", pintarExtras);

// Lo que se manda: los elegidos que el rol no trae (la base también los descarta).
function extrasParaGuardar() {
  const delRol = new Set(rolPorId($("usrRol").value)?.permisos || []);
  return [...extrasElegidos].filter(c => !delRol.has(c));
}

async function abrirUsuario(u) {
  usuarioEditado = u;

  if (!u) {
    const resultado = await datos.adminEmpleadosSinUsuario(empleado.token);
    if (resultado.sesionVencida) return sesionVencida();
    if (resultado.error) {
      ui.toast(resultado.error, "error");
      return;
    }
    sinUsuario = resultado.lista;
  }

  // Número primero: distingue a las que se llaman igual.
  $("usrEmpleado").innerHTML = `<option value="">Elige del personal</option>` +
    sinUsuario.map(e => `<option value="${e.id}">${ui.esc(e.numero_empleado)} · ${ui.esc(e.nombre)}</option>`).join("");
  $("usrSinEmpleados").textContent = !u && !sinUsuario.length
    ? "Todo el personal activo ya es usuario. Da de alta a la persona en Empleados primero."
    : "";

  $("usrCampoEmpleado").classList.toggle("oculto", Boolean(u));
  $("usrQuien").classList.toggle("oculto", !u);
  $("usrQuien").innerHTML = u ? `<strong>${ui.esc(u.numero_empleado)}</strong> · ${ui.esc(u.nombre)}` : "";

  // Roles activos, más el que ya tiene aunque esté inactivo (para no cambiárselo sin querer).
  const visibles = roles.filter(r => r.activo || r.id === u?.rol_id);
  $("usrRol").innerHTML = `<option value="">Elige un rol</option>` +
    visibles.map(r => `<option value="${r.id}">${ui.esc(r.nombre)}${r.activo ? "" : " (inactivo)"}</option>`).join("");
  $("usrRol").value = u ? u.rol_id : "";

  $("usrTitulo").textContent = u ? "Editar usuario" : "Nuevo usuario";
  $("usrClaves").classList.toggle("oculto", Boolean(u));
  $("usrPassword").value = "";
  $("usrPassword2").value = "";
  extrasElegidos = new Set(u ? u.permisos_extra : []);
  pintarExtras();
  errorUsuario("");

  cerrarUsr = ui.abrirModal(fondoUsr, { foco: u ? "#usrRol" : "#usrEmpleado" });
}

formUsr.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarUsuario"), guardarUsuario);
});

async function guardarUsuario() {
  const empleadoId = $("usrEmpleado").value;
  const rolId = $("usrRol").value;
  const password = $("usrPassword").value;

  if (!usuarioEditado && !empleadoId) return errorUsuario("Elige al empleado.", $("usrEmpleado"));
  if (!rolId) return errorUsuario("Elige el rol.", $("usrRol"));
  if (!usuarioEditado) {
    if (password.length < CLAVE_MIN) {
      return errorUsuario(`La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`, $("usrPassword"));
    }
    if (password !== $("usrPassword2").value) {
      return errorUsuario("Las dos contraseñas no coinciden.", $("usrPassword2"));
    }
  }

  const resultado = await datos.adminGuardarUsuario(empleado.token, {
    id: usuarioEditado ? usuarioEditado.id : null,
    empleado_id: usuarioEditado ? null : empleadoId,
    rol_id: rolId,
    activo: usuarioEditado ? usuarioEditado.activo : true,
    password: usuarioEditado ? null : password,
    permisos_extra: extrasParaGuardar()
  });

  if (resultado.sesionVencida) {
    cerrarUsr();
    return sesionVencida();
  }
  if (resultado.error) return errorUsuario(resultado.error);

  const nombre = usuarioEditado ? usuarioEditado.nombre : $("usrEmpleado").selectedOptions[0].textContent;
  cerrarUsr();
  ui.toast(usuarioEditado ? `${nombre}: guardado` : `${nombre}: ya puede entrar`, "exito");
  if (usuarioEditado && usuarioEditado.empleado_id === empleado.id) {
    ui.toast("Tus cambios de permisos aplican cuando vuelvas a entrar.", "info");
  }
  await cargarTodo();
}

// ---------- contraseña nueva ----------

const fondoClave = $("modalClave");
const formClave = fondoClave.querySelector("form");
let cerrarClave = null;
let usuarioClave = null;

fondoClave.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarClave && cerrarClave()));
const errorClave = (texto, campo) => errorEnDialogo(formClave, "claveError", texto, campo);

function abrirClave(u) {
  usuarioClave = u;
  $("claveTitulo").textContent = `Contraseña nueva de ${u.nombre} (${u.numero_empleado})`;
  $("clavePassword").value = "";
  $("clavePassword2").value = "";
  errorClave("");
  cerrarClave = ui.abrirModal(fondoClave, { foco: "#clavePassword" });
}

formClave.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarClave"), guardarClave);
});

async function guardarClave() {
  const password = $("clavePassword").value;

  if (password.length < CLAVE_MIN) {
    return errorClave(`La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`, $("clavePassword"));
  }
  if (password !== $("clavePassword2").value) {
    return errorClave("Las dos contraseñas no coinciden.", $("clavePassword2"));
  }

  const resultado = await datos.adminGuardarUsuario(empleado.token, {
    id: usuarioClave.id, rol_id: usuarioClave.rol_id, activo: usuarioClave.activo,
    password, permisos_extra: null
  });

  if (resultado.sesionVencida) {
    cerrarClave();
    return sesionVencida();
  }
  if (resultado.error) return errorClave(resultado.error);

  cerrarClave();
  ui.toast(`${usuarioClave.nombre}: contraseña cambiada`, "exito");
}
