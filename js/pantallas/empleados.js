// Empleados: el personal del negocio (plan 017, rehecho en el 018). Solo con el
// permiso `empleados`. Aquí no hay contraseña ni rol: quién entra al sistema se
// decide en Usuarios. El sueldo solo se ve y se cambia con `ver_sueldos`; la
// base lo esconde y lo ignora sin ese permiso. Nada se borra: quien se va se
// desactiva, y si era usuario ya no puede entrar.

const $ = id => document.getElementById(id);

let empleados = [];

// Las mismas reglas que el teléfono de la orden: solo dígitos, máximo 10.
const NO_DIGITO = /\D/g;
const TELEFONO_MAX = 10;

const verSueldos = tienePermiso("ver_sueldos");

// ---------- arranque ----------

// sesion.js ya manda a otra pantalla sin el permiso; esto evita pintar y consultar mientras.
if (!tienePermiso("empleados")) {
  $("sinAcceso").innerHTML = ui.vacio(
    "Tu usuario no tiene acceso a Empleados",
    "Pide a un administrador que revise tu rol.",
    "alerta"
  );
  $("sinAcceso").classList.remove("oculto");
} else {
  $("contenido").classList.remove("oculto");
  $("empCampoSueldo").classList.toggle("oculto", !verSueldos);
  cargarEmpleados();
}

async function sesionVencida() {
  await ui.alerta("Tu sesión venció. Vuelve a entrar para seguir.", { titulo: "Sesión vencida", tono: "aviso" });
  cerrarSesion();
}

const normal = texto => String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function limpiarCampo(input, patron, maximo) {
  const limpio = input.value.replace(patron, "").slice(0, maximo || undefined);
  if (limpio !== input.value) {
    const pos = input.selectionStart - (input.value.length - limpio.length);
    input.value = limpio;
    input.setSelectionRange(Math.max(0, pos), Math.max(0, pos));
  }
}

// Si entra al sistema: sí (activo), con acceso desactivado, o no.
function insigniaUsuario(e) {
  if (!e.es_usuario) return '<span class="texto-tenue">No</span>';
  return e.usuario_activo
    ? '<span class="insignia insignia-info insignia-sin-punto">Sí</span>'
    : '<span class="insignia insignia-sin-punto">Desactivado</span>';
}

// ---------- lista ----------

async function cargarEmpleados() {
  const resultado = await datos.adminListarEmpleados(empleado.token);

  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    $("listaEmpleados").innerHTML = ui.vacio("No se pudo cargar la lista", resultado.error, "alerta");
    return;
  }

  empleados = resultado.lista;
  pintarEmpleados();
}

function pintarEmpleados() {
  const texto = normal($("buscarEmpleado").value.trim());
  const estado = $("filtroEstado").value;

  const lista = empleados.filter(e =>
    (estado === "todos" || (estado === "activos") === Boolean(e.activo))
    && (!texto || normal(e.nombre).includes(texto) || String(e.numero_empleado).includes(texto))
  );

  const n = lista.length;
  $("conteoEmpleados").textContent = `${n} ${n === 1 ? "empleado" : "empleados"}`;

  if (!n) {
    $("listaEmpleados").innerHTML = ui.vacio("Sin empleados", "Ninguno cumple con la búsqueda o el filtro.", "buscar");
    return;
  }

  $("listaEmpleados").innerHTML = `
    <div class="tabla-contenedor">
      <table class="tabla catalogos-tabla">
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Nombre</th>
            <th scope="col">Teléfono</th>
            ${verSueldos ? '<th scope="col" class="num">Sueldo semanal</th>' : ""}
            <th scope="col">Entra al sistema</th>
            <th scope="col">Estado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          ${lista.map(e => `
            <tr class="${e.activo ? "" : "catalogos-inactivo"}">
              <td><strong>${ui.esc(e.numero_empleado)}</strong></td>
              <td>
                ${ui.esc(e.nombre)}
                ${e.id === empleado.id ? '<span class="insignia insignia-marca insignia-sin-punto">Tú</span>' : ""}
              </td>
              <td class="texto-tenue">${e.telefono ? ui.esc(e.telefono) : "—"}</td>
              ${verSueldos ? `<td class="num importe">${ui.dinero(e.sueldo_semanal)}</td>` : ""}
              <td>${insigniaUsuario(e)}</td>
              <td><span class="insignia ${e.activo ? "insignia-exito" : ""}">${e.activo ? "Activo" : "Inactivo"}</span></td>
              <td class="acciones-celda">
                <button type="button" class="btn btn-secundario btn-sm" data-editar="${e.id}">
                  ${ui.icono("editar", "icono-sm")}<span>Editar</span>
                </button>
                <button type="button" class="btn ${e.activo ? "btn-peligro-suave" : "btn-contorno"} btn-sm" data-activar="${e.id}">
                  ${e.activo ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

$("buscarEmpleado").addEventListener("input", pintarEmpleados);
$("filtroEstado").addEventListener("change", pintarEmpleados);

$("listaEmpleados").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const quien = empleados.find(x => x.id === (b.dataset.editar || b.dataset.activar));
  if (!quien) return;

  if (b.dataset.editar) return abrirEmpleado(quien);
  if (b.dataset.activar) ui.ocupado(b, () => cambiarActivo(quien));
});

// Error dentro de un diálogo: el mensaje abajo y el campo marcado.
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

async function cambiarActivo(quien) {
  const activar = !quien.activo;

  let mensaje;
  if (activar) {
    mensaje = quien.es_usuario
      ? `${quien.nombre} vuelve al personal activo y, si su usuario está activo, puede volver a entrar al sistema.`
      : `${quien.nombre} vuelve al personal activo.`;
  } else {
    mensaje = quien.es_usuario && quien.usuario_activo
      ? `${quien.nombre} sale del personal activo y también pierde el acceso al sistema; si tiene la sesión abierta, deja de servirle. Lo que registró se queda.`
      : `${quien.nombre} sale del personal activo. Lo que registró se queda.`;
  }

  const ok = await ui.confirmar(mensaje, {
    titulo: activar ? "¿Activar al empleado?" : "¿Desactivar al empleado?",
    aceptar: activar ? "Activar" : "Desactivar",
    peligro: !activar
  });
  if (!ok) return;

  const resultado = await datos.adminGuardarEmpleado(empleado.token, { ...quien, activo: activar });

  if (resultado.sesionVencida) return sesionVencida();
  if (resultado.error) {
    ui.toast(resultado.error, "error");
    return;
  }

  ui.toast(`${quien.nombre}: ${activar ? "activado" : "desactivado"}`, "exito");
  await cargarEmpleados();
}

// ---------- alta y cambio ----------

const fondoEmp = $("modalEmpleado");
const formEmp = fondoEmp.querySelector("form");
let cerrarEmp = null;
let empleadoEditado = null;

fondoEmp.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => cerrarEmp && cerrarEmp()));
$("btnNuevoEmpleado").addEventListener("click", () => abrirEmpleado(null));

$("empNumero").addEventListener("input", () => limpiarCampo($("empNumero"), NO_DIGITO, 10));
$("empTelefono").addEventListener("input", () => limpiarCampo($("empTelefono"), NO_DIGITO, TELEFONO_MAX));

const errorEmpleado = (texto, campo) => errorEnDialogo(formEmp, "empError", texto, campo);

function abrirEmpleado(quien) {
  empleadoEditado = quien;

  $("empTitulo").textContent = quien ? "Editar empleado" : "Nuevo empleado";
  $("empNumero").value = quien ? quien.numero_empleado : "";
  $("empNombre").value = quien ? quien.nombre : "";
  $("empTelefono").value = quien ? quien.telefono || "" : "";
  $("empSueldo").value = quien && quien.sueldo_semanal != null ? Number(quien.sueldo_semanal).toFixed(2) : "";
  errorEmpleado("");

  cerrarEmp = ui.abrirModal(fondoEmp, { foco: quien ? "#empNombre" : "#empNumero" });
}

formEmp.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado($("btnGuardarEmpleado"), guardarEmpleado);
});

async function guardarEmpleado() {
  const numero = $("empNumero").value.trim();
  const nombre = $("empNombre").value.replace(/\s+/g, " ").trim();
  const telefono = $("empTelefono").value.trim();

  if (!numero) return errorEmpleado("Escribe el número de empleado.", $("empNumero"));
  if (!nombre) return errorEmpleado("Escribe el nombre.", $("empNombre"));

  // Sin ver_sueldos el sueldo no se manda: la base lo conserva (o lo deja en 0 en un alta).
  let sueldo = null;
  if (verSueldos) {
    const sueldoTexto = $("empSueldo").value.trim();
    sueldo = Number(sueldoTexto);
    if (sueldoTexto === "" || !Number.isFinite(sueldo) || sueldo < 0) {
      return errorEmpleado("Escribe el sueldo semanal (cero o más).", $("empSueldo"));
    }
    sueldo = Math.round(sueldo * 100) / 100;
  }

  const resultado = await datos.adminGuardarEmpleado(empleado.token, {
    id: empleadoEditado ? empleadoEditado.id : null,
    numero_empleado: numero,
    nombre,
    telefono,
    sueldo_semanal: sueldo,
    activo: empleadoEditado ? empleadoEditado.activo : true
  });

  if (resultado.sesionVencida) {
    cerrarEmp();
    return sesionVencida();
  }
  if (resultado.error) return errorEmpleado(resultado.error);

  cerrarEmp();
  ui.toast(empleadoEditado ? `${nombre}: guardado` : `${nombre}: dado de alta`, "exito");
  await cargarEmpleados();
}
