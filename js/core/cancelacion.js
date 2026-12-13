// ============================================================
// CANCELAR UN PEDIDO (planes 016 y 018)
// ============================================================
// Diálogo compartido por Pedidos, Cuentas e Historial. Pide el motivo (de una
// lista; "Otro" exige texto). El botón solo aparece con el permiso "Cancelar
// un pedido". Con "Autorizar cancelación" no se pide nada más; sin él, otro
// usuario que lo tenga escribe su número y su contraseña. La base (RPC
// `cancelar_pedido`) revisa el token, los permisos, la contraseña con bcrypt y
// que el pedido no tenga nada cobrado; aquí solo se valida la forma.
//
// Depende de `ui` y `datos`; al llamarse usa `empleado`, `tienePermiso` y
// `cerrarSesion` (sesion.js).
// Define el global `cancelaciones`.

const cancelaciones = (() => {

  const MOTIVOS = [
    { valor: "cliente_se_fue", texto: "El cliente se fue" },
    { valor: "error_captura", texto: "Error de captura" },
    { valor: "duplicado", texto: "Pedido duplicado" },
    { valor: "otro", texto: "Otro" }
  ];

  const TEXTO_MOTIVO = Object.fromEntries(MOTIVOS.map(m => [m.valor, m.texto]));

  function montar() {
    if (document.getElementById("modalCancelar")) return;

    document.body.insertAdjacentHTML("beforeend", `
      <div id="modalCancelar" class="modal-fondo oculto">
        <form class="dialogo" role="dialog" aria-modal="true" aria-labelledby="cnTitulo" novalidate autocomplete="off">
          <header class="dialogo-cabecera">
            <div>
              <h2 id="cnTitulo">Cancelar pedido</h2>
              <p id="cnAyuda"></p>
            </div>
            <button type="button" class="btn btn-fantasma btn-icono" data-cerrar aria-label="Cerrar">${ui.icono("cerrar")}</button>
          </header>
          <div class="dialogo-cuerpo">
            <fieldset class="campo cancelar-motivos">
              <legend class="campo-etiqueta">Motivo <span class="requerido">*</span></legend>
              ${MOTIVOS.map(m => `
                <label class="cancelar-motivo">
                  <input type="radio" name="cnMotivo" value="${m.valor}">
                  <span>${ui.esc(m.texto)}</span>
                </label>`).join("")}
            </fieldset>
            <div class="campo">
              <label class="campo-etiqueta" for="cnDetalle">Detalle <span class="requerido oculto" id="cnDetalleReq">*</span></label>
              <textarea id="cnDetalle" class="entrada" rows="2" maxlength="200" placeholder="Opcional, salvo con «Otro»"></textarea>
            </div>
            <div class="cancelar-autoriza">
              <p class="texto-sm texto-tenue">Tu usuario no puede autorizar cancelaciones. Pide a alguien que sí pueda que escriba su número y su contraseña.</p>
              <div class="campo">
                <label class="campo-etiqueta" for="cnNumero">Número de quien autoriza <span class="requerido">*</span></label>
                <input type="text" id="cnNumero" class="entrada" inputmode="numeric" maxlength="20">
              </div>
              <div class="campo">
                <label class="campo-etiqueta" for="cnPassword">Contraseña <span class="requerido">*</span></label>
                <input type="password" id="cnPassword" class="entrada" autocomplete="off">
              </div>
            </div>
            <p class="campo-error oculto" id="cnError" role="alert"></p>
          </div>
          <footer class="dialogo-pie">
            <button type="button" class="btn btn-secundario" data-cerrar>No cancelar</button>
            <button type="submit" class="btn btn-peligro" id="cnConfirmar">Cancelar pedido</button>
          </footer>
        </form>
      </div>`);
  }

  function mostrarError(texto, campo) {
    const error = document.getElementById("cnError");
    error.innerHTML = texto ? `${ui.icono("alerta", "icono-sm")}<span>${ui.esc(texto)}</span>` : "";
    error.classList.toggle("oculto", !texto);
    if (campo) campo.focus();
  }

  // `orden`: al menos { id, folio } y, si se tiene, el nombre del cliente.
  // Devuelve true si el pedido quedó cancelado.
  function cancelar(orden) {
    montar();

    const fondo = document.getElementById("modalCancelar");
    const form = fondo.querySelector("form");
    const detalle = document.getElementById("cnDetalle");
    const numero = document.getElementById("cnNumero");
    const password = document.getElementById("cnPassword");
    const boton = document.getElementById("cnConfirmar");

    const cliente = orden.nombre_cliente || orden.referencia || "";
    document.getElementById("cnTitulo").innerText = `Cancelar pedido #${ui.folio(orden)}`;
    document.getElementById("cnAyuda").innerText = `${cliente ? `${cliente}. ` : ""}Sale de Pedidos y de la mesa; queda en el Historial con su motivo.`;

    form.reset();
    // Con el permiso de autorizar, se autoriza solo: no se pide nada más.
    const autorizaSolo = tienePermiso("autorizar_cancelacion");
    fondo.querySelector(".cancelar-autoriza").classList.toggle("oculto", autorizaSolo);
    numero.value = "";
    document.getElementById("cnDetalleReq").classList.add("oculto");
    mostrarError("");

    return new Promise(resolver => {
      let cancelada = false;

      const cerrar = ui.abrirModal(fondo, {
        foco: 'input[name="cnMotivo"]',
        alCerrar: () => {
          form.removeEventListener("submit", alEnviar);
          form.removeEventListener("change", alCambiar);
          botonesCerrar.forEach(b => b.removeEventListener("click", cerrarDialogo));
          password.value = "";
          resolver(cancelada);
        }
      });

      const botonesCerrar = [...fondo.querySelectorAll("[data-cerrar]")];
      function cerrarDialogo() { cerrar(); }
      botonesCerrar.forEach(b => b.addEventListener("click", cerrarDialogo));

      function alCambiar(e) {
        if (e.target.name !== "cnMotivo") return;
        document.getElementById("cnDetalleReq").classList.toggle("oculto", e.target.value !== "otro");
        mostrarError("");
      }

      function alEnviar(e) {
        e.preventDefault();
        ui.ocupado(boton, async () => {
          const motivo = form.querySelector('input[name="cnMotivo"]:checked')?.value;
          const texto = detalle.value.replace(/\s+/g, " ").trim();

          if (!motivo) return mostrarError("Elige el motivo.", form.querySelector('input[name="cnMotivo"]'));
          if (motivo === "otro" && !texto) return mostrarError("Con «Otro», escribe el motivo.", detalle);
          if (!autorizaSolo) {
            if (!numero.value.trim()) return mostrarError("Escribe el número de quien autoriza.", numero);
            if (!password.value) return mostrarError("Escribe la contraseña de quien autoriza.", password);
          }

          const resultado = await datos.cancelarPedido(
            empleado.token, orden.id, motivo, texto,
            autorizaSolo ? null : numero.value.trim(),
            autorizaSolo ? null : password.value
          );

          if (resultado.sesionVencida) {
            cerrar();
            await ui.alerta("Tu sesión venció. Vuelve a entrar para seguir.", { titulo: "Sesión vencida", tono: "aviso" });
            cerrarSesion();
            return;
          }

          if (resultado.error !== undefined) {
            password.value = "";
            mostrarError(resultado.error, /autorizaci/i.test(resultado.error) ? password : null);
            return;
          }

          cancelada = true;
          cerrar();
          ui.toast(`Pedido #${ui.folio(orden)} cancelado`, "exito");
        });
      }

      form.addEventListener("submit", alEnviar);
      form.addEventListener("change", alCambiar);
    });
  }

  // Un pedido se puede cancelar si el usuario tiene el permiso, sigue abierto y
  // no tiene nada cobrado. La base lo vuelve a revisar (también busca pagos).
  function sePuede(orden) {
    return tienePermiso("cancelar_pedido")
      && orden.estado === "abierta" && !(orden.orden_items || []).some(i => i.pagado);
  }

  return { cancelar, sePuede, TEXTO_MOTIVO };

})();
