@AGENTS.md

# MÓR Commerce — reglas del proyecto

- Especificación: `docs/MOR-PLAN.md`. Progreso: `docs/TASKS.md` (actualizar al terminar cada tarea).
- Trabajar una fase por vez. No declarar probado lo que no se ejecutó.
- Identidad: `docs/BRAND.md`. Activos en `src/config/brand.ts`; logos en `public/brand/logos/`, referencias internas en `references/brand/` (nunca dentro de `public/`). Monogramas: propuesta pendiente de aprobación, no usar.
- Marca visible siempre "MÓR" (con acento). Colores/tipos solo vía tokens de `src/app/globals.css`; nada de hex en componentes.
- No inventar precios, materiales, stock, políticas, contacto ni fotos. Usar los marcadores existentes.
- Datos ficticios solo en `src/data/demo/` y marcados "Datos de prueba". Acciones no implementadas: "Disponible en una siguiente fase", nunca éxito simulado.
- Sin localStorage para inventario/ventas/permisos/sesión. La "Vista de rol" del panel demo no es autorización.
- Supabase: autorización en RLS + grants + RPC; `requireStaff`/`assertAdmin` en servidor; proxy solo refresca sesión. Seguridad documentada en `docs/SECURITY.md`.
- Todo cambio de esquema = nueva migración en `supabase/migrations/` (nunca cambios manuales en el Dashboard). Regenerar tipos con `npm run db:types`.
- Secret key solo en `src/lib/supabase/admin.ts` y scripts locales; jamás `NEXT_PUBLIC_`. Scripts de desarrollo exigen `MOR_SUPABASE_ENV=development`.
- Fuentes de datos (`NEXT_PUBLIC_DATA_SOURCE`): demo | supabase | none, nunca mezcladas.
- La matriz de permisos (`src/lib/permissions.ts`) es server-only; el cliente solo recibe los permisos de su rol. No importar la matriz en componentes cliente.
- Catálogo: admin y operation lo gestionan (`can_manage_catalog`); borrar productos/variantes, categorías, colecciones y costos son solo admin.
- Inventario (3A): solo por RPC `inventory_*` (ledger inmutable, balances proyectados, idempotencia). Apertura: admin u operation en sus ubicaciones, una vez; ajustes y reclasificación: solo admin; seller sin acceso. Pruebas: limpiar solo IDs exactos propios + `real-data-guard` (ver `docs/INVENTORY-3A-DESIGN.md §11`).
- Compras (3B): costos solo en `private.purchase_order_item_costs` vía RPC `admin_*`; operation usa solo RPC sanitizadas (`receiving_*`, `purchase_receive`, `receipt_history`) sin importes. Recepciones/correcciones inmutables; proveedor = tienda concreta. Landed cost = Fase 3C.
- Pruebas con `next dev` en segundo plano: al terminar, cerrar el árbol de procesos completo (un `next dev` huérfano degrada todo el panel).
- Usuarios: el panel solo asigna `operation`/`seller`; crear o promover `admin` es SQL del propietario. Nunca borrar usuarios: desactivar. Admin API (secret key) solo en Server Actions con `assertAdmin()`.
- Nunca usar correos/contraseñas reales en seeds, tests, SQL o docs. Usuarios de prueba: `*@mor-commerce.test`.
- Acceso a datos solo a través de `src/lib/data/*`. Tipos de dominio en `src/types/domain.ts`.
- No publicar, no tocar DNS ni producción. Secretos solo en `.env.local`.
- Verificar con `npm run check` (lint + typecheck + build).
