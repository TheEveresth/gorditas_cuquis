# 009 — Avance

| Fecha | Qué se hizo |
|---|---|
| 2026-11-21 | Escritos `01_rls_revoke_rls_auto_enable.sql` y su rollback. Sin ejecutar. |
| 2026-12-13 | El usuario corrió `01`. Comprobado en solo lectura: `proacl` = `postgres=X`, `service_role=X`, sin `anon` ni `authenticated`; `ensure_rls` sigue con `evtenabled = O`. Plan cerrado. |

## Estado BD

| Script | Estado |
|---|---|
| `sql/01_rls_revoke_rls_auto_enable.sql` | ejecutado por el usuario; comprobado el 2026-12-13 |
| `sql/99_rollback_rls_auto_enable.sql` | escrito; solo si hay que deshacer |
