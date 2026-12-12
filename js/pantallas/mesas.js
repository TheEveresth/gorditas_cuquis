// Mapa de mesas: cada mesa con su estado (libre u ocupada), sus cuentas
// abiertas y el total actual. "Ocupada" = tiene al menos una cuenta abierta;
// no hay plano físico ni capacidad en la base, así que no se dibujan.

async function cargarMesas() {
  const data = await datos.mesasActivasConOrdenes();
  const contenedor = document.getElementById("mesas");

  if (!data) {
    contenedor.innerHTML = ui.vacio("No se pudieron cargar las mesas", "Revisa la conexión y recarga la página.", "alerta");
    return;
  }

  if (data.length === 0) {
    contenedor.innerHTML = ui.vacio("No hay mesas activas", "", "mesa");
    return;
  }

  contenedor.innerHTML = "";
  let ocupadas = 0;

  data.forEach(mesa => {
    const cuentasAbiertas = (mesa.ordenes || []).filter(o => o.estado === "abierta");
    const totalMesa = cuentasAbiertas.reduce((sum, orden) => sum + Number(orden.total || 0), 0);
    const ocupada = cuentasAbiertas.length > 0;
    if (ocupada) ocupadas++;

    const card = document.createElement("button");
    card.type = "button";
    card.className = `mesa ${ocupada ? "ocupada" : ""}`;
    card.setAttribute("aria-label", `Mesa ${mesa.numero}, ${ocupada ? `ocupada, ${cuentasAbiertas.length} cuenta(s), ${ui.dinero(totalMesa)}` : "libre"}`);

    card.innerHTML = `
      <div class="mesa-cabecera">
        <span class="mesa-numero"><small>Mesa</small>${ui.esc(mesa.numero)}</span>
        <span class="insignia ${ocupada ? "insignia-marca" : "insignia-exito"}">${ocupada ? "Ocupada" : "Libre"}</span>
      </div>
      <div class="mesa-datos">
        <span>${ocupada ? `${cuentasAbiertas.length} cuenta${cuentasAbiertas.length === 1 ? "" : "s"} abierta${cuentasAbiertas.length === 1 ? "" : "s"}` : "Sin cuentas abiertas"}</span>
        ${ocupada ? `<strong>${ui.dinero(totalMesa)}</strong>` : ""}
      </div>
      <span class="mesa-accion">${ocupada ? "Ver cuentas" : "Abrir cuenta"}${ui.icono("adelante", "icono-sm")}</span>`;

    card.addEventListener("click", () => ui.ocupado(card, () => seleccionarMesa(mesa.id)));
    contenedor.appendChild(card);
  });

  document.getElementById("resumenMesas").innerHTML = `
    <span class="insignia insignia-exito">${data.length - ocupadas} libre${data.length - ocupadas === 1 ? "" : "s"}</span>
    <span class="insignia insignia-marca">${ocupadas} ocupada${ocupadas === 1 ? "" : "s"}</span>`;
}

async function seleccionarMesa(mesaId) {
  const data = await datos.mesaPorId(mesaId);

  if (!data) return;

  localStorage.setItem("mesa", JSON.stringify(data));
  window.location.href = "cuentas.html";
}

cargarMesas();
