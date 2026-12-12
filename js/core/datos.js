// ============================================================
// CAPA DE DATOS
// ============================================================
// Todas las consultas a la base viven aqui. Una pantalla NO escribe
// `db.from(...)` ni `db.rpc(...)`: llama a `datos.<operacion>()`.
//
// Para que sirve:
//   - los nombres de tablas y columnas estan en un solo archivo, asi que un
//     cambio de esquema se arregla aqui y no en ocho pantallas;
//   - cada pantalla queda con la mitad de codigo, porque el manejo del error
//     ya esta hecho;
//   - se ve de un vistazo todo lo que el navegador puede pedirle a la base.
//
// CONTRATO (igual en todas las funciones):
//   - lecturas y altas  -> devuelven el dato, o `null` si fallo;
//   - cambios y borrados -> devuelven `true` o `false`;
//   - si fallo, esta capa YA le aviso al usuario y lo registro en la consola.
//     La pantalla solo tiene que cortar:  if (!x) return;
//   - el `mensaje` es opcional y sirve para que el aviso diga lo que esa
//     pantalla espera ("Error al abrir cuenta" vs "Error al cargar la orden").
//
// Esto no es seguridad: quien quiera puede llamar a la base por su cuenta con
// la llave publica. Lo que se puede hacer o no lo deciden las politicas RLS,
// los GRANT y las RPC de la base. Ver .claude/skills/supabase-cuquis.

// El aviso sale como notificación de ui.js; si ui.js no cargó, como alert.
function avisarError(mensaje, error) {
  console.error(mensaje, error);

  if (typeof ui !== "undefined") {
    ui.toast(mensaje, "error");
  } else {
    alert(mensaje);
  }
}

const datos = {

  // ----------------------------------------------------------
  // SESION
  // ----------------------------------------------------------

  // Devuelve el empleado si la contrasena es correcta, `null` si no coincide,
  // o `undefined` si la base no respondio (en ese caso ya se aviso).
  // La contrasena se verifica con bcrypt DENTRO de la base: la tabla
  // `empleados` no es legible desde el navegador.
  async login(numero, password) {
    const { data, error } = await db.rpc("login_empleado", {
      p_numero: numero,
      p_password: password
    });

    if (error) {
      avisarError("Error al conectar con la base de datos", error);
      return undefined;
    }

    const empleado = Array.isArray(data) ? data[0] : data;
    return empleado || null;
  },

  // ----------------------------------------------------------
  // CATALOGO
  // ----------------------------------------------------------

  async categoriasActivas() {
    const { data, error } = await db
      .from("categorias")
      .select("*")
      .eq("activa", true)
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar categorías", error);
      return null;
    }

    return data;
  },

  async productosActivos() {
    const { data, error } = await db
      .from("productos")
      .select("*")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      avisarError("Error al cargar productos", error);
      return null;
    }

    return data;
  },

  // Grupos, modificadores activos y parejas sin comision, para armar el precio
  // de la gordita en la captura. Devuelve { grupos, modificadores, excepciones }.
  async catalogoModificadores() {
    const [grupos, modificadores, excepciones] = await Promise.all([
      db.from("modificador_grupos").select("*").order("orden", { ascending: true }),
      db.from("modificadores").select("*").eq("activo", true)
        .order("precio_delta", { ascending: true })
        .order("nombre", { ascending: true }),
      db.from("modificador_excepciones").select("modificador_id, con_modificador_id")
    ]);

    const error = grupos.error || modificadores.error || excepciones.error;

    if (error) {
      avisarError("Error al cargar los guisos", error);
      return null;
    }

    return {
      grupos: grupos.data,
      modificadores: modificadores.data,
      excepciones: excepciones.data
    };
  },

  async mesasActivas() {
    const { data, error } = await db
      .from("mesas")
      .select("*")
      .eq("activa", true)
      .order("numero", { ascending: true });

    if (error) {
      avisarError("Error al cargar mesas", error);
      return null;
    }

    return data;
  },

  // Las mesas con sus ordenes, para pintar el total de cada una.
  async mesasActivasConOrdenes() {
    const { data, error } = await db
      .from("mesas")
      .select(`
        *,
        ordenes (
          id,
          total,
          estado
        )
      `)
      .eq("activa", true)
      .order("numero", { ascending: true });

    if (error) {
      avisarError("Error al cargar mesas", error);
      return null;
    }

    return data;
  },

  async mesaPorId(mesaId, mensaje = "Error al seleccionar mesa") {
    const { data, error } = await db
      .from("mesas")
      .select("*")
      .eq("id", mesaId)
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // ----------------------------------------------------------
  // ORDENES
  // ----------------------------------------------------------

  async ordenPorId(ordenId, mensaje = "Error al cargar la orden") {
    const { data, error } = await db
      .from("ordenes")
      .select("*")
      .eq("id", ordenId)
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // Cuentas abiertas de una mesa, con lo necesario para sumar su total.
  async cuentasAbiertasDeMesa(mesaId) {
    const { data, error } = await db
      .from("ordenes")
      .select(`
        *,
        orden_items (
          cantidad,
          precio_unitario
        )
      `)
      .eq("mesa_id", mesaId)
      .eq("estado", "abierta")
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar cuentas", error);
      return null;
    }

    return data;
  },

  // Cola de la cocina: TODAS las ordenes abiertas, de mesa y para llevar, en
  // orden de llegada. Trae `mesas` para que la tarjeta pueda decir "Mesa 3".
  async ordenesAbiertasDeCocina() {
    const { data, error } = await db
      .from("ordenes")
      .select(`
        *,
        mesas (
          numero,
          nombre
        ),
        orden_items (
          cantidad,
          precio_unitario,
          nombre_personalizado,
          notas,
          productos (
            nombre
          ),
          orden_item_modificadores (
            nombre,
            precio_delta,
            modificadores ( grupo )
          )
        )
      `)
      .eq("estado", "abierta")
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar la cola de cocina", error);
      return null;
    }

    return data;
  },

  // Para el dashboard: los cobros desde una fecha (ISO). Las ventas se cuentan
  // por el PAGO, no por la orden: una cuenta que se abre un dia y se cobra al
  // siguiente se contaba antes en ninguno de los dos
  // (.docs/003_deuda/010_VentasDelDiaPorFechaDeAlta.md).
  // `orden_id` viene para poder contar cuantas cuentas distintas se cobraron.
  // Ojo con los reportes historicos: los pagos anteriores al 2026-11-14 traen
  // el monto inflado (deuda 006).
  async pagosDesde(desde) {
    const { data, error } = await db
      .from("pagos_venta")
      .select("monto, orden_id, metodo_pago, fecha")
      .gte("fecha", desde);

    if (error) {
      avisarError("Error al cargar las ventas del día", error);
      return null;
    }

    return data;
  },

  // Los pagos de una orden, para el ticket de venta.
  async pagosDeOrden(ordenId) {
    const { data, error } = await db
      .from("pagos_venta")
      .select("metodo_pago, monto, fecha")
      .eq("orden_id", ordenId)
      .order("fecha", { ascending: true });

    if (error) {
      avisarError("Error al cargar los pagos de la orden", error);
      return null;
    }

    return data;
  },

  // Historial: ordenes de cualquier estado, la mas nueva primero, con filtros
  // que se combinan (todos opcionales):
  //   folio     numero de orden exacto
  //   nombre    parte del nombre o la referencia
  //   telefono  parte del telefono (solo digitos)
  //   desde / hasta   Date, por fecha de ALTA de la orden (dias completos)
  //   estado    "abierta" | "por_preparar" | "servido" | "listo" | "cerrada" | "cancelada"
  // Pagina de `limite` desde `inicio`. Devuelve { filas, total } o null.
  async historialOrdenes(filtros = {}, { inicio = 0, limite = 50 } = {}) {
    let consulta = db
      .from("ordenes")
      .select(`
        id, folio, tipo, estado, estado_preparacion, nombre_cliente, referencia,
        telefono_cliente, created_at, closed_at, mesa_id,
        mesas ( numero ),
        orden_items ( cantidad, precio_unitario )
      `, { count: "exact" })
      .order("folio", { ascending: false })
      .range(inicio, inicio + limite - 1);

    if (filtros.folio) consulta = consulta.eq("folio", filtros.folio);

    if (filtros.nombre) {
      // Lo que rompe la sintaxis de `or` de PostgREST se quita.
      const texto = filtros.nombre.replace(/[,()*%\\"]/g, " ").trim();
      if (texto) consulta = consulta.or(`nombre_cliente.ilike.*${texto}*,referencia.ilike.*${texto}*`);
    }

    if (filtros.telefono) consulta = consulta.ilike("telefono_cliente", `%${filtros.telefono}%`);
    if (filtros.desde) consulta = consulta.gte("created_at", filtros.desde.toISOString());
    if (filtros.hasta) consulta = consulta.lt("created_at", filtros.hasta.toISOString());

    switch (filtros.estado) {
      case "abierta":
      case "cerrada":
      case "cancelada":
        consulta = consulta.eq("estado", filtros.estado);
        break;
      case "por_preparar":
        consulta = consulta.eq("estado", "abierta").in("estado_preparacion", ["pendiente", "en_produccion"]);
        break;
      case "servido":
      case "listo":
        consulta = consulta.eq("estado", "abierta").eq("estado_preparacion", filtros.estado);
        break;
    }

    const { data, error, count } = await consulta;

    if (error) {
      avisarError("Error al consultar el historial", error);
      return null;
    }

    return { filas: data, total: count ?? data.length };
  },

  // Resumen de las ordenes abiertas para el panel: mesas ocupadas, lo que
  // falta por preparar y la actividad reciente. Sin renglones: es ligera.
  async ordenesAbiertasResumen() {
    const { data, error } = await db
      .from("ordenes")
      .select("id, folio, tipo, mesa_id, estado_preparacion, nombre_cliente, referencia, total, created_at, mesas ( numero )")
      .eq("estado", "abierta")
      .order("created_at", { ascending: false });

    if (error) {
      avisarError("Error al cargar las órdenes abiertas", error);
      return null;
    }

    return data;
  },

  // `campos` son las columnas de `ordenes`; devuelve la orden creada.
  async crearOrden(campos, mensaje = "Error al crear la cuenta") {
    const { data, error } = await db
      .from("ordenes")
      .insert([campos])
      .select()
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  async actualizarTotalesOrden(ordenId, subtotal, total) {
    const { error } = await db
      .from("ordenes")
      .update({ subtotal, total })
      .eq("id", ordenId);

    if (error) {
      avisarError("Error al actualizar total de la cuenta", error);
      return false;
    }

    return true;
  },

  // Cambia columnas de una orden ABIERTA (datos del cliente, notas, totales,
  // estado de preparacion). Devuelve false si fallo o si ya no estaba abierta.
  async actualizarOrden(ordenId, campos, mensaje = "Error al actualizar la orden") {
    const { data, error } = await db
      .from("ordenes")
      .update(campos)
      .eq("id", ordenId)
      .eq("estado", "abierta")
      .select("id");

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    if (!data || data.length === 0) {
      ui.toast("La orden ya no está abierta: no se guardó el cambio", "aviso");
      return false;
    }

    return true;
  },

  // `estado`: un valor del check de ordenes.estado_preparacion
  // (ver modeloOrden.siguienteEstado). No toca el pago ni cierra la orden.
  async cambiarEstadoPreparacion(ordenId, estado) {
    const { error } = await db
      .from("ordenes")
      .update({ estado_preparacion: estado })
      .eq("id", ordenId)
      .eq("estado", "abierta");

    if (error) {
      avisarError("Error al cambiar el estado del pedido", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // PAQUETES
  // ----------------------------------------------------------

  // Devuelve los paquetes con sus renglones, tal como vienen de la base.
  // Quien los pinta decide como aplanarlos.
  async paquetesDeOrden(ordenId) {
    const { data, error } = await db
      .from("orden_paquetes")
      .select(`
        id,
        nombre,
        created_at,
        orden_items (
          id,
          producto_id,
          nombre_personalizado,
          cantidad,
          precio_unitario,
          pagado,
          notas,
          productos (
            nombre
          ),
          orden_item_modificadores (
            nombre,
            precio_delta,
            modificadores ( grupo )
          )
        )
      `)
      .eq("orden_id", ordenId)
      .order("created_at", { ascending: true });

    if (error) {
      avisarError("Error al cargar paquetes", error);
      return null;
    }

    return data;
  },

  async crearPaquete(ordenId, nombre, mensaje = "Error al crear paquete") {
    const { data, error } = await db
      .from("orden_paquetes")
      .insert([{ orden_id: ordenId, nombre }])
      .select()
      .single();

    if (error) {
      avisarError(mensaje, error);
      return null;
    }

    return data;
  },

  // Solo un paquete vacio: los renglones se borran antes (sus modificadores
  // se van en cascada).
  async eliminarPaquete(paqueteId) {
    const { error } = await db
      .from("orden_paquetes")
      .delete()
      .eq("id", paqueteId);

    if (error) {
      avisarError("Error al quitar el paquete", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // RENGLONES DE LA ORDEN
  // ----------------------------------------------------------

  async agregarItem(item, mensaje = "Error al agregar producto") {
    const { error } = await db
      .from("orden_items")
      .insert([item]);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  async agregarItems(items, mensaje = "Error al agregar los productos") {
    const { error } = await db
      .from("orden_items")
      .insert(items);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  // Un renglon que lleva modificadores (la gordita): primero el renglon, para
  // tener su id, y luego lo que lleva. No es atomico: si falla el segundo
  // paso el renglon queda con su precio correcto pero sin el detalle, y se
  // avisa. El dinero vive en `precio_unitario`, no en los modificadores.
  async agregarItemConModificadores(item, modificadores, mensaje = "Error al agregar producto") {
    const { data, error } = await db
      .from("orden_items")
      .insert([item])
      .select("id")
      .single();

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    const filas = modificadores.map(m => ({
      orden_item_id: data.id,
      modificador_id: m.modificador_id,
      nombre: m.nombre,
      precio_delta: m.precio_delta
    }));

    const { error: errorMods } = await db
      .from("orden_item_modificadores")
      .insert(filas);

    if (errorMods) {
      avisarError("Se guardó la gordita, pero no lo que lleva. Revisa la cuenta.", errorMods);
      return false;
    }

    return true;
  },

  async cambiarCantidadItem(itemId, cantidad, mensaje = "Error al actualizar producto") {
    const { error } = await db
      .from("orden_items")
      .update({ cantidad })
      .eq("id", itemId);

    if (error) {
      avisarError(mensaje, error);
      return false;
    }

    return true;
  },

  async eliminarItem(itemId) {
    const { error } = await db
      .from("orden_items")
      .delete()
      .eq("id", itemId);

    if (error) {
      avisarError("Error al eliminar producto", error);
      return false;
    }

    return true;
  },

  // ----------------------------------------------------------
  // COBRO
  // ----------------------------------------------------------

  // Todo el cobro ocurre en UNA transaccion dentro de la base: registra el
  // pago, marca los renglones y cierra la cuenta si ya no queda nada. El monto
  // lo calcula la base a partir de los renglones; el navegador no manda
  // importes. Devuelve { total_cobrado, items_cobrados, pendientes, cerrada }.
  async cobrarItems(ordenId, itemIds, metodo, empleadoId) {
    const { data, error } = await db.rpc("cobrar_items", {
      p_orden_id: ordenId,
      p_item_ids: itemIds,
      p_metodo: metodo,
      p_empleado_id: empleadoId
    });

    if (error) {
      avisarError(`Error al cobrar: ${error.message}`, error);
      return null;
    }

    return data;
  }

};
