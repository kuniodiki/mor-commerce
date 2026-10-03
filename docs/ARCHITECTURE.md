# MÓR Commerce — Arquitectura

## Estado de partida (Fase 0, 2026-10-02)

La carpeta `MORJOYERIA` contenía únicamente `MOR-Plan-Claude-Code.md` (movido a `docs/MOR-PLAN.md`).
No había repositorio git, código de la web actual, logo, fotografías ni exportaciones de Canva.
**No se ha auditado ni modificado el sitio publicado en morjoyeria.com**: su stack, hosting y
contenido siguen sin conocerse; la migración/sustitución queda pendiente (ver TASKS).

## Stack

| Pieza | Versión | Motivo |
|---|---|---|
| Next.js (App Router) | 16.3.8 | Web + panel en una app; SSG para la tienda |
| React | 19.2.8 | Requerido por Next 16 |
| TypeScript | 5.x (strict) | Contratos de dominio tipados |
| Tailwind CSS | 4.x | Tokens vía `@theme` en CSS |
| lucide-react | 1.x | Íconos del panel |
| Node | ≥ 20.9 (probado con 20.19.4) | Requisito de Next 16 |

Futuro (Fase 2+): Supabase PostgreSQL, Auth y Storage. **Aún no instalado ni conectado.**

> Next 16 trae cambios respecto a versiones anteriores (`params` es `Promise`, helpers
> globales `PageProps`/`LayoutProps`, `middleware` → `proxy`). Ver `AGENTS.md`: consultar
> `node_modules/next/dist/docs/` antes de usar APIs nuevas.

## Estructura

```
docs/                       Plan maestro y documentación viva
public/brand/logos/         Logos oficiales (únicos activos de marca públicos)
references/brand/           Referencias internas: PDFs, tokens JSON, README, monogramas (propuesta). No públicas
src/
  app/
    layout.tsx              Raíz: fuentes, metadata, lang es-MX
    globals.css             TOKENS de diseño (@theme)
    robots.ts               noindex total en demo; /panel siempre excluido
    not-found.tsx
    (store)/                Web pública (grupo de rutas, comparte header/footer)
      page.tsx              Home
      colecciones/ categoria/[slug]/ producto/[slug]/
      cuidados/ envios/ cambios/ contacto/
    panel/                  Panel privado (noindex)
      layout.tsx            Provider demo + shell; sin demo → aviso "Fase 2"
      page.tsx              Inicio
      nueva-venta/ ventas/ productos/ inventario/ compras/ transferencias/ configuracion/
  components/
    ui/                     Primitivas de marca: Button, Badge, Logo, ProductImage, pending
    store/                  Header, footer, tarjetas, grid, InfoPage, VariantPicker, WhatsApp
    panel/                  Shell, contexto demo, ui compacta, scope por rol
      views/                Una vista por pantalla
      pos/                  POS: carrito (reducer), hoja de variante, diálogo demo
  config/                   site (contacto, navegación), brand (activos de marca), demo (flag), panel-nav
  data/
    categories.ts           Categorías reales
    locations.ts            Ubicaciones previstas (Poza Rica, Puebla, Xalapa)
    demo/                   DATOS DE PRUEBA (ficticios)
  lib/
    data/catalog.ts         Acceso al catálogo público (proyección)
    data/operations.ts      Acceso a datos del panel
    permissions.ts          Matriz de permisos (solo UI en Fase 1)
    format.ts               Dinero (centavos MXN), fechas (America/Mexico_City), SKU
  types/domain.ts           Modelo de dominio completo (ver DATA-MODEL.md)
```

## Decisiones

1. **Proyecto nuevo y paralelo.** No hay código de la web actual; se construye en paralelo
   como indica el plan §3. Las redirecciones desde rutas antiguas se definirán cuando se inspeccione el sitio actual.
2. **Una sola app** para web y panel (`/panel`), compartiendo tipos y catálogo.
3. **Capa de acceso a datos** (`src/lib/data/*`) como única puerta: hoy devuelve datos demo;
   en Fase 2 consultará Supabase sin cambiar los componentes.
4. **Proyección pública.** La tienda recibe `PublicProduct` (sin costos, sin stock por ubicación,
   sin vendedores). Los precios demo **no** se exponen en la web: se muestra “Precio por confirmar”.
5. **Modo demo explícito** (`src/config/demo.ts`):
   - `NEXT_PUBLIC_DEMO_MODE=true|false` lo fuerza; sin definir → activo en `next dev`, inactivo en `next build`.
   - Sin demo: la web muestra estados vacíos y `/panel` muestra “acceso en Fase 2”.
   - Con demo: franja “Datos de prueba” en la web, franja “MODO DEMO — DATOS DE PRUEBA” en el panel, `robots: disallow /`.
6. **Sin persistencia falsa.** El carrito del POS vive en memoria (`useReducer`). No se usa
   localStorage para inventario, ventas ni permisos. Confirmar venta muestra “no se registró”.
7. **Vista de rol (demo).** El selector del panel cambia rol/ubicación en memoria para revisar
   la UI por permisos. **No es autorización.** Los datos demo (incluidos costos ficticios) llegan
   al navegador; en Fase 2 los costos nunca saldrán del servidor para roles sin permiso.
8. **Dinero en centavos enteros**, fechas ISO UTC, presentación en `America/Mexico_City`.
9. **SEO**: tienda estática (SSG). Productos demo con `noindex`. Panel con `noindex` y excluido en robots.

## Rutas

| Ruta | Tipo | Estado |
|---|---|---|
| `/` | Estática | Home completa |
| `/colecciones` | Estática | Colecciones o estado vacío |
| `/categoria/[slug]` | SSG (4 categorías) | Grid + navegación entre categorías |
| `/producto/[slug]` | SSG (demo) / 404 | Galería 4:5, variantes, datos pendientes |
| `/cuidados`, `/envios`, `/cambios` | Estáticas | Estructura editable con “Contenido pendiente” |
| `/contacto` | Estática | Datos “Por confirmar”, WhatsApp configurable |
| `/panel/*` | Estáticas (cliente) | Demo; ver TASKS |

## Preparación para Supabase (Fase 2)

1. Instalar `@supabase/supabase-js` y `@supabase/ssr` (versiones vigentes; revisar docs oficiales).
2. Variables en `.env.local` (plantilla en `.env.example`). `SUPABASE_SERVICE_ROLE_KEY` solo en servidor.
3. Migraciones SQL desde `docs/DATA-MODEL.md` (`supabase/migrations/`), con RLS por ubicación/propietario
   y esquema separado para costos.
4. Clientes: navegador (anon) y servidor (cookies) en `src/lib/supabase/`.
5. `proxy.ts` (antes `middleware`) para refrescar sesión; verificación de sesión **en servidor** en `panel/layout.tsx`
   y en cada operación.
6. Reemplazar el cuerpo de `src/lib/data/*.ts` por consultas; los tipos de `src/types/domain.ts` son el contrato.
7. Escrituras críticas (venta, recepción, transferencia, ajuste) como funciones RPC transaccionales e idempotentes.
8. Fotografías: bucket público solo para imágenes publicadas; archivos privados aparte.
9. Pruebas locales de Supabase pueden requerir Docker; si no está disponible, usar un proyecto de desarrollo separado. Nunca producción.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en http://localhost:3000 (demo activo) |
| `npm run lint` | ESLint (config Next core-web-vitals + TS) |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run build` | Build de producción (demo inactivo salvo que se fuerce) |
| `npm run check` | lint + typecheck + build |
