// Login. La contraseña se verifica dentro de la base (bcrypt, RPC
// login_empleado); la tabla empleados no se consulta desde el navegador.

const formLogin = document.getElementById("formLogin");
const btnLogin = document.getElementById("btnLogin");
const inputNumero = document.getElementById("numero");
const inputPassword = document.getElementById("password");
const loginError = document.getElementById("loginError");

// El formulario cubre el Enter de los dos campos.
formLogin.addEventListener("submit", e => {
  e.preventDefault();
  ui.ocupado(btnLogin, login);
});

[inputNumero, inputPassword].forEach(input => {
  input.addEventListener("input", () => mostrarError(""));
});

function mostrarError(mensaje) {
  loginError.innerHTML = mensaje ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(mensaje)}</span>` : "";
  loginError.classList.toggle("oculto", !mensaje);
  inputPassword.setAttribute("aria-invalid", mensaje ? "true" : "false");
}

async function login() {
  const numero = inputNumero.value.trim();
  const password = inputPassword.value.trim();

  if (!numero || !password) {
    mostrarError("Ingresa número de empleado y contraseña.");
    (numero ? inputPassword : inputNumero).focus();
    return;
  }

  const empleado = await datos.login(numero, password);

  // undefined = la base no respondió y datos.js ya avisó.
  if (empleado === undefined) {
    return;
  }

  if (!empleado) {
    mostrarError("Número de empleado o contraseña incorrectos.");
    inputPassword.select();
    return;
  }

  localStorage.setItem("empleado", JSON.stringify(empleado));
  window.location.href = "dashboard.html";
}
