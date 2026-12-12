// Sesion del empleado. La cargan todas las pantallas menos index.html (el
// login): si no hay empleado guardado, regresa al login. Va despues de
// datos.js y antes de shell.js y del script de la pantalla.
const empleado = JSON.parse(localStorage.getItem("empleado") || "null");

if (!empleado) {
  window.location.href = "index.html";
}

// Lo que se borra al salir: la sesion y el contexto de trabajo. Se conservan
// las preferencias del equipo (barra plegada) y el registro de comandas
// impresas, que es de la impresora y no de la persona.
const LLAVES_DE_SESION = ["empleado", "mesa", "ordenActual"];

// La usa el boton "Cerrar sesion" de la barra lateral (shell.js).
function cerrarSesion() {
  LLAVES_DE_SESION.forEach(llave => localStorage.removeItem(llave));
  window.location.href = "index.html";
}
