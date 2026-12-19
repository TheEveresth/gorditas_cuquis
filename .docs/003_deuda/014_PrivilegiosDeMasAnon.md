# 014 — `anon` tiene `TRUNCATE`, `TRIGGER` y `REFERENCES` en todas las tablas

**Riesgo:** bajo · **Estado:** cerrada el 2026-12-18 · Detectada el 2026-12-11 (comprobando los scripts del
plan 013)

**Avance 2026-12-12 (plan 016, script 06):** `anon` ya no tiene `INSERT` en `pagos_venta`; un
pago solo entra por `cobrar_items_pagos`. Las tablas de caja nuevas solo tienen `SELECT`. Lo demás
de esta deuda sigue igual.

**Relacionada 2026-12-12 (cierre del plan 018):** la deuda [019](019_OperacionesSinToken.md),
las escrituras del día sin token ni permiso en la base. Conviene cerrarlas juntas.

Además de los permisos que dan los scripts, `anon` tiene en las tablas de `public` el
privilegio `TRUNCATE` y otros que el POS no usa: `TRIGGER`, `REFERENCES` y, por ser Postgres 17,
`MAINTAIN`. Visto en las cuatro tablas nuevas del plan 013 y en `productos`, `categorias`,
`orden_items`, `pagos_venta` y `empleados`, incluida `empleados`, que no tiene `SELECT`.

## Cerrada (2026-12-18)

Script `01` del plan [021](../002_specs/021_PermisosBase/), corrido por el usuario. Ninguna tabla
ni secuencia de `public` da ya `TRUNCATE`, `TRIGGER`, `REFERENCES`, `MAINTAIN` (ni `UPDATE` en
secuencias) a `anon` o `authenticated`, y las tablas nuevas de `postgres` ya no nacen con ellos.
La escritura directa que sí usa el POS sigue; quitarla es la deuda 019.

## De dónde salen

De los privilegios por defecto del esquema `public` (`pg_default_acl`): toda tabla que crea el
rol `postgres` le da a `anon` y a `authenticated` `Dxtm` (`TRUNCATE`, `REFERENCES`, `TRIGGER`,
`MAINTAIN`). **Ningún script del proyecto los pidió**, y cada tabla nueva los vuelve a recibir.

## Por qué el riesgo es bajo

- **PostgREST no expone `TRUNCATE`** ni ninguno de los otros tres: con la llave `publishable`
  no hay forma de pedirlos. Solo los usaría alguien conectado directo a Postgres como `anon`, y
  esa conexión pide la contraseña de la base.
- `TRUNCATE` **se salta RLS**. Por eso no es solo ruido: si algún día se abre un acceso directo a
  la base, o una función `security definer` mal escrita ejecuta SQL dinámico, sería la forma de
  vaciar `pagos_venta` sin que ninguna política lo detenga.

## Cómo se cierra

Paso 1 del plan [021](../002_specs/021_PermisosBase/) (antes se pensó en el 009),
`sql/01_rls_quitar_privilegios_de_mas.sql`, **lo ejecuta el usuario**, con dos partes:

1. `revoke truncate, trigger, references, maintain on all tables in schema public from anon,
   authenticated;`
2. `alter default privileges for role postgres in schema public revoke truncate, trigger,
   references, maintain on tables from anon, authenticated;`, para que las tablas nuevas ya no
   nazcan con ellos.

Antes de escribirlo hay que comprobar que ninguna RPC (`cobrar_items_pagos`, `iniciar_sesion`) ni el
disparador `ensure_rls` dependan de esos privilegios. Los `SELECT`, `INSERT`, `UPDATE` y
`DELETE` que sí usa el POS no se tocan.

Al tocar las tablas de `supabase_admin` (su `pg_default_acl` da todo a `anon`) se revisa aparte:
son de Supabase y no se cambian sin leer su documentación.
