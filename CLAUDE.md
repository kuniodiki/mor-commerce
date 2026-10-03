@AGENTS.md

# MÓR Commerce — reglas del proyecto

- Especificación: `docs/MOR-PLAN.md`. Progreso: `docs/TASKS.md` (actualizar al terminar cada tarea).
- Trabajar una fase por vez. No declarar probado lo que no se ejecutó.
- Identidad: `docs/BRAND.md`. Activos en `src/config/brand.ts`; logos en `public/brand/logos/`, referencias internas en `references/brand/` (nunca dentro de `public/`). Monogramas: propuesta pendiente de aprobación, no usar.
- Marca visible siempre "MÓR" (con acento). Colores/tipos solo vía tokens de `src/app/globals.css`; nada de hex en componentes.
- No inventar precios, materiales, stock, políticas, contacto ni fotos. Usar los marcadores existentes.
- Datos ficticios solo en `src/data/demo/` y marcados "Datos de prueba". Acciones no implementadas: "Disponible en una siguiente fase", nunca éxito simulado.
- Sin localStorage para inventario/ventas/permisos. La "Vista de rol" del panel no es autorización.
- Acceso a datos solo a través de `src/lib/data/*`. Tipos de dominio en `src/types/domain.ts`.
- No publicar, no tocar DNS ni producción. Secretos solo en `.env.local`.
- Verificar con `npm run check` (lint + typecheck + build).
