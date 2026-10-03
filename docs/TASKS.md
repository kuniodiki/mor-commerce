# MÓR Commerce — Registro de progreso

Estados: **Hecho** · **En progreso** · **Pendiente** · **Bloqueado**
Última actualización: 2026-10-02 (Fase 1 — identidad cerrada con decisiones del propietario, sin commit).

## Resumen

| Fase | Estado |
|---|---|
| 0 — Preparación | **Hecho** (con pendientes externos: auditoría del sitio actual y activos de marca) |
| 1 — Web + UI + POS demo | **Hecho** · identidad con activos oficiales: **Hecho** (pendiente de commit) |
| 2 — Base y acceso (Supabase, Auth, RLS) | **Pendiente — siguiente etapa** |
| 3–6 | Pendiente |

## Fase 0 — Preparación

| Tarea | Estado | Notas |
|---|---|---|
| Inspeccionar `MORJOYERIA` | Hecho | Solo contenía el plan maestro. Sin git, código, logo ni fotos |
| Plan maestro en `docs/MOR-PLAN.md` | Hecho | Movido desde la raíz (contenido sin cambios) |
| Inicializar git local | Hecho | Rama `main`, sin remoto |
| `.gitignore` con `.env*`, claves y secretos | Hecho | Verificado con `git check-ignore` |
| `.env.example` sin valores | Hecho | |
| Definir stack | Hecho | Next 16.3.8 + React 19 + TS + Tailwind 4 |
| Documentación base (BRAND, ARCHITECTURE, DATA-MODEL, TASKS, README) | Hecho | |
| Auditar sitio actual morjoyeria.com (stack, hosting, rutas, SEO) | Pendiente | No hay acceso al código; no se tocó el sitio publicado |
| Activos de marca reales en el proyecto | Hecho | Logos en `public/brand/logos/`; PDFs, README, tokens JSON y monogramas (propuesta) en `references/brand/` (no públicos) |

## Fase 1 — Web + UI + POS demo

| Tarea | Estado | Notas |
|---|---|---|
| Tokens de diseño centralizados | Hecho | `src/app/globals.css` |
| Componentes base (Button, Badge, Logo, ProductImage, pendientes) | Hecho | |
| Logo oficial integrado (sustituye marcador) | Hecho | `brandLogos` en `src/config/brand.ts`; negro en fondos claros, blanco en negro/vino |
| Marcadores de foto 4:5 reemplazables | Hecho | |
| Header/menú móvil, footer | Hecho | Corregido: el menú móvil se abría con altura 0 (backdrop-filter del header); ahora overlay a pantalla completa |
| Home (hero, categorías, colección, editorial, destacados, contacto) | Hecho | Frases oficiales del Brand Kit/catálogo; campaña sobre vino; separadores vino |
| `/colecciones`, `/categoria/[slug]`, `/producto/[slug]` | Hecho | Productos demo marcados |
| `/cuidados`, `/envios`, `/cambios`, `/contacto` | Hecho | Estructura con “Contenido pendiente” |
| Shell del panel (lateral escritorio, barra inferior móvil, hoja “Más”) | Hecho | |
| Inicio (dashboard demo) | Hecho | |
| Nueva venta — POS demo | Hecho | Buscar → variante → cantidad → ticket → pago → confirmar (no registra) |
| Ventas, Productos, Inventario (lectura demo) | Hecho | |
| Compras, Transferencias (estructura + flujo explicado) | Hecho | Acciones “Disponible en una siguiente fase” |
| Configuración (usuarios demo, ubicaciones, matriz de permisos) | Hecho | |
| Vista previa por rol (solo UI) | Hecho | No es autorización |
| Modo demo / sin demo | Hecho | Sin demo: estados vacíos y aviso en `/panel` |
| lint / typecheck / build | Hecho | Pasan (ver README) |
| Responsive 360/375/390/escritorio | Hecho | Sin desbordamiento horizontal en 17 rutas a 360 y 390px tras integrar logos |
| Contrastar UI con Brand Kit, ficha y catálogo | Hecho | Ver discrepancias en `docs/BRAND.md` |
| Favicon / icono de app | Bloqueado | Monograma pendiente de aprobación; se retiró el favicon por defecto de Next.js |
| Contacto confirmado (WhatsApp, Instagram, Facebook, web) | Hecho | Desde Brand Kit y `brand-tokens.json` |

## Pendientes de contenido real

| Elemento | Estado |
|---|---|
| Logo aprobado — PNG negro y blanco | Hecho (recibido) |
| Logo en SVG / vectorial | Pendiente — solo hay PNG |
| Logo vino | Pendiente — no existe variante |
| Versión canónica del logo negro | Hecho — decidido: logo negro espaciado (Brand Kit “Logo negro original”) |
| Aprobación del monograma M (favicon, icono) | Pendiente — propuesta pendiente de aprobación; `approved: false` |
| Fotografías de producto y editoriales | Bloqueado — los PDF solo contienen muestras, no inventario |
| Textos de marca | Parcial — frases oficiales aplicadas; párrafo editorial y textos de estado siguen provisionales |
| PDFs de referencia fuera de `public/` | Hecho — movidos a `references/brand/pdf/`; verificado que no se sirven por URL |
| Proporción de fotografía de producto | Hecho — decidido 4:5 |
| Productos reales, SKU, precios, materiales, medidas | Pendiente |
| Políticas de cuidados, envíos, cambios | Pendiente |
| Datos de contacto: correo y ciudad | Pendiente (WhatsApp, Instagram, Facebook y web ya confirmados) |
| Tipo de cada ubicación (bodega/custodia/vendedor/tienda) | Pendiente |
| Guía de tallas | Pendiente |

## Fase 2 — Base y acceso (siguiente etapa, no iniciada)

| Tarea | Estado |
|---|---|
| Proyecto Supabase de desarrollo (separado de producción) | Pendiente |
| Migraciones según DATA-MODEL | Pendiente |
| Supabase Auth con invitación; `proxy.ts` + verificación en servidor | Pendiente |
| Perfiles, roles, `user_locations`; impedir autoasignación de rol | Pendiente |
| RLS por ubicación/propietario; esquema `private` para costos | Pendiente |
| CRUD de catálogo/variantes/fotos (Storage) | Pendiente |
| Pruebas de permisos con admin, operación Poza Rica y vendedor Puebla | Pendiente |
| Sustituir `src/lib/data/*` por consultas reales | Pendiente |

## Fases 3–6
Ver `docs/MOR-PLAN.md §8`. Compras/inventario (3), venta y transferencias reales (4), reportes y carga inicial (5), puesta en marcha (6).

## Pendientes técnicos

| Tarea | Estado | Notas |
|---|---|---|
| Revisar 5 vulnerabilidades **high** de `npm audit` | Pendiente | Dependencias transitivas del scaffold. No se aplicó `npm audit fix --force` (forzaría cambios mayores de versión). Resolver antes de producción |

## Observaciones técnicas

- Existe un `package-lock.json` en `C:\Users\kunio` (fuera del proyecto); se fijó `turbopack.root` para que Next no lo tome como raíz. No se modificó ese archivo.
