-- EJECUCION MANUAL. Un agente no ejecuta este script.
-- Plan:      021_PermisosBase          Paso: rollback del 4
-- Proposito: quitar las funciones que crea 03_fn_cobro_con_token.sql.
-- Requiere:  03_fn_cobro_con_token.sql; y antes, regresar datos.js a la version que llama
--            cobrar_items_pagos y cerrar_orden_pagada sin token.
-- Rollback:  este es el rollback
-- Verificar: la consulta del final sale vacia.

drop function if exists public.cobrar_items_pagos_sesion(uuid, uuid, uuid[], jsonb);
drop function if exists public.cerrar_orden_pagada_sesion(uuid, uuid);
drop function if exists public.sesion_con_alguno(uuid, text[]);

notify pgrst, 'reload schema';

select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('sesion_con_alguno', 'cobrar_items_pagos_sesion', 'cerrar_orden_pagada_sesion');
