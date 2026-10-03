# MÓR Commerce — Registro de progreso

Estados: **Hecho** · **En progreso** · **Pendiente** · **Bloqueado**
Última actualización: 2026-10-02 (cierre de Fases 0 y 1).

## Resumen

| Fase | Estado |
|---|---|
| 0 — Preparación | **Hecho** (con pendientes externos: auditoría del sitio actual y activos de marca) |
| 1 — Web + UI + POS demo | **Hecho** |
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
| Activos de marca reales en el proyecto | Bloqueado | Faltan logo aprobado, Brand Kit, ficha “PRUEBA DISEÑO”, catálogo de 6 páginas |

## Fase 1 — Web + UI + POS demo

| Tarea | Estado | Notas |
|---|---|---|
| Tokens de diseño centralizados | Hecho | `src/app/globals.css` |
| Componentes base (Button, Badge, Logo, ProductImage, pendientes) | Hecho | |
| Marcador de logo reemplazable | Hecho | “LOGO MÓR — ARCHIVO FINAL PENDIENTE” |
| Marcadores de foto 4:5 reemplazables | Hecho | |
| Header/menú móvil, footer | Hecho | |
| Home (hero, categorías, colección, editorial, destacados, contacto) | Hecho | Textos de marca provisionales |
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
| Responsive 360/375/escritorio | Hecho | Sin desbordamiento horizontal en las 18 rutas a 360px |
| Contrastar UI con exportaciones reales del Brand Kit | Bloqueado | Falta el material |

## Pendientes de contenido real

| Elemento | Estado |
|---|---|
| Logo aprobado (SVG/PNG, versiones clara y oscura) | Bloqueado |
| Fotografías de producto y editoriales | Bloqueado |
| Textos de marca (hero, bloque editorial) | Pendiente — aprobar los provisionales |
| Productos reales, SKU, precios, materiales, medidas | Pendiente |
| Políticas de cuidados, envíos, cambios | Pendiente |
| Datos de contacto (WhatsApp, correo, Instagram, ciudad) | Pendiente |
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
