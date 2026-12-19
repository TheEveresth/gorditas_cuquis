# 004 — 16 tablas con RLS y sin políticas

**Riesgo:** bajo · **Estado:** cerrada el 2026-12-18 · Detectada el 2026-11-14

Las tablas de nómina, inventario, gastos, clientes y catálogos auxiliares tienen RLS prendido y
**cero políticas** (lista en `.docs/001_arquitectura/esquema-bd.md`).

**Cerrada (2026-12-18, plan 021):** tras el script `01`, `anon` y `authenticated` no tienen
**ningún** privilegio en las 22 tablas con RLS y sin políticas (las 16 de módulos sin estrenar y
las de sesión, usuarios, roles y bitácora). RLS sin política y sin `GRANT` es el estado cerrado
a propósito; el aviso del linter (nivel INFO) se acepta. Lo que sigue valiendo: cada módulo abre
lo suyo con política **y** `GRANT`, o con una RPC si es sensible.

**Qué provocaba:** nada hoy — son módulos sin estrenar y nadie las consulta. El riesgo es de
diagnóstico: quien vea el linter de Supabase puede creer que algo está roto, y quien les haga
una pantalla puede "arreglar" el permiso abriendo la tabla a `anon` en lugar de pensar qué debe
ver el navegador.

**Cómo se cierra:** cada módulo, al recibir su pantalla, define su política **y** su `GRANT` en
un script de `sql/`. Lo sensible (sueldos, costos) no se abre: se expone con una RPC. Ver skill
`supabase-cuquis`.

**Plan:** [021](../002_specs/021_PermisosBase/) (2026-12-13).
