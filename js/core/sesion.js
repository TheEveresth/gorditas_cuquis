// Sesion del empleado. La cargan todas las pantallas menos index.html (el
// login): si no hay empleado guardado, regresa al login. Va despues de
// datos.js y antes de shell.js y del script de la pantalla.
//
// Desde el plan 017 la sesion trae un `token` que la base verifica en las
// operaciones delicadas, y desde el 018 sus `permisos` (los del rol + los
// extras del usuario). Una sesion sin token, sin permisos (de antes del
// cambio) o ya vencida obliga a entrar de nuevo.
const empleado = (() => {
  const guardado = JSON.parse(localStorage.getItem("empleado") || "null");
  const vencida = !guardado || !guardado.token || !Array.isArray(guardado.permisos)
    || !guardado.expira_at || new Date(guardado.expira_at) <= new Date();

  if (vencida) {
    localStorage.removeItem("empleado");
    return null;
  }

  return guardado;
})();

// Solo decide que se muestra (menu, botones, pantallas). Lo que de verdad
// impide un cambio delicado es la base: las RPC revisan el permiso del token.
// Un cambio de permisos aplica al volver a entrar.
function tienePermiso(clave) {
  return Boolean(empleado?.permisos?.includes(clave));
}

// Cada pantalla y el permiso que la abre, en el orden en que se busca la
// primera permitida despues del login. cuentas va con mesas; pos es el cobro.
const PANTALLAS = [
  { id: "dashboard", href: "dashboard.html", permiso: "panel", nombre: "Panel" },
  { id: "tomar-orden", href: "tomar-orden.html", permiso: "nueva_orden", nombre: "Nueva orden" },
  { id: "mesas", href: "mesas.html", permiso: "mesas", nombre: "Mesas" },
  { id: "cuentas", href: "cuentas.html", permiso: "mesas", nombre: "Cuentas de mesa" },
  { id: "pedidos", href: "pedidos.html", permiso: "pedidos", nombre: "Pedidos" },
  { id: "pos", href: "pos.html", permiso: "cobro", nombre: "Cobro" },
  { id: "historial", href: "historial.html", permiso: "historial", nombre: "Historial" },
  { id: "caja", href: "caja.html", permiso: "caja", nombre: "Caja" },
  { id: "catalogos", href: "catalogos.html", permiso: "catalogos", nombre: "Catálogos" },
  { id: "empleados", href: "empleados.html", permiso: "empleados", nombre: "Empleados" },
  { id: "usuarios", href: "usuarios.html", permiso: "usuarios", nombre: "Usuarios" },
  { id: "roles", href: "roles.html", permiso: "roles", nombre: "Roles" }
];

const primeraPantalla = () => PANTALLAS.find(p => tienePermiso(p.permiso))?.href || null;

// Lo que se borra al salir: la sesion y el contexto de trabajo. Se conservan
// las preferencias del equipo (barra plegada) y el registro de comandas
// impresas, que es de la impresora y no de la persona.
const LLAVES_DE_SESION = ["empleado", "mesa", "ordenActual"];

// Aviso para la pantalla a la que se llega (lo muestra shell.js o el login).
const LLAVE_AVISO = "avisoAcceso";

// La usa el boton "Cerrar sesion" de la barra lateral (shell.js). Si la base no
// responde se sale igual: el token vence solo.
async function cerrarSesion() {
  if (empleado?.token) {
    await datos.cerrarSesion(empleado.token);
  }

  LLAVES_DE_SESION.forEach(llave => localStorage.removeItem(llave));
  window.location.href = "index.html";
}

// ---------- guardia de la pantalla ----------
// Sin sesion, al login. Sin permiso para esta pantalla, a la primera que si
// tenga, con un aviso. Sin ninguna pantalla, se cierra la sesion.
// Un script clasico no puede detener a los que siguen: la pantalla alcanza a
// arrancar antes de irse, y lo que lea ya lo permite la llave publica.
const accesoPermitido = (() => {
  if (!empleado) {
    window.location.replace("index.html");
    return false;
  }

  const pantalla = PANTALLAS.find(p => p.id === document.body.dataset.pantalla);
  if (!pantalla || tienePermiso(pantalla.permiso)) return true;

  const destino = primeraPantalla();
  if (!destino) {
    sessionStorage.setItem(LLAVE_AVISO, "Tu usuario no tiene pantallas asignadas. Pide a un administrador que revise su rol.");
    cerrarSesion();
    return false;
  }

  sessionStorage.setItem(LLAVE_AVISO, `Tu usuario no tiene acceso a ${pantalla.nombre}.`);
  window.location.replace(destino);
  return false;
})();
