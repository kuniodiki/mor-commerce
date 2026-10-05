# MÓR Commerce

Plataforma de la joyería **MÓR**: web pública de la marca, catálogo y panel privado
con punto de venta, inventario por ubicación, compras, transferencias y permisos.

- Web pública prevista: `morjoyeria.com`
- Panel privado previsto: `morjoyeria.com/panel`

> **Estado (2026-10-05):** Fases 0–3A cerradas (tag `phase-3a-complete`); Fase 3B (proveedores, compras y
> recepciones) terminada funcionalmente, pendiente de commit. Despliegue de prueba en Netlify con Supabase de
> desarrollo; el dominio y el sitio actual no se han modificado. Siguiente: Fase 3C (costo puesto).

Especificación principal: [`docs/MOR-PLAN.md`](docs/MOR-PLAN.md).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · lucide-react ·
Supabase (PostgreSQL, Auth, Storage) vía `@supabase/ssr`.

## Instalar

Requisitos: Node.js ≥ 20.9 y npm.

```bash
npm install
```

Para la demo no hace falta configurar nada. Para Supabase ver “Supabase (desarrollo)” más abajo.

## Ejecutar

```bash
npm run dev
```

Abrir http://localhost:3000 (web) y http://localhost:3000/panel (panel demo).

## Build y verificación

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

`npm run check` ejecuta lint + typecheck + build.

## Qué es demo

Con `npm run dev` el **modo demo** está activo:

- Web: franja “Datos de prueba”; productos ficticios (`Anillo Demo 01`, …) con “Precio por confirmar”.
- Panel: franja “MODO DEMO — DATOS DE PRUEBA”; usuarios, existencias, costos y ventas ficticios.
- POS: el flujo completo funciona en pantalla, pero **confirmar no registra ninguna venta ni modifica inventario**.
- “Vista de rol” en el panel: previsualiza la interfaz por rol. **No es seguridad.**

Control: `NEXT_PUBLIC_DATA_SOURCE=demo|supabase|none` (ver `docs/ARCHITECTURE.md`). Sin definir:
`supabase` si está configurado; si no, `demo` en `dev` y `none` en `build/start`. Nunca se mezclan.

## Supabase (desarrollo)

Solo un proyecto de **desarrollo**; nunca producción. Detalles de seguridad en `docs/SECURITY.md`.

1. Crear `.env.local` a partir de `.env.example` con `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server-only) y `MOR_SUPABASE_ENV=development`.
2. Aplicar migraciones:
   - Nube: `npx supabase login` → `npx supabase link --project-ref <ref>` → `npm run db:push`
   - Local (Docker Desktop): `npm run db:start` (aplica migraciones) → copiar URL y claves que imprime.
3. Regenerar tipos: `npm run db:types:linked` (nube) o `npm run db:types` (local).
4. Usuarios de prueba: `npm run test:users` (guarda contraseñas en `.env.test.local`, ignorado por git).
5. Pruebas de seguridad, CRUD, usuarios, catálogo de operación, inventario y compras: `npm run test:rls` (178/178).
   Qué recibe cada rol, Server Actions directas y recuperación de contraseña: `npm run test:panel` con
   `npm run dev` en marcha (63/63).
   Con Node 20 los scripts usan `--experimental-websocket` (ya incluido en npm scripts); se recomienda Node 22.
6. `npm run dev` → `/panel` pedirá acceso.

### Usuarios

- **Invitar** (admin): Panel → Configuración → *Invitar usuario* → nombre, correo, Operación o Vendedor,
  ubicaciones. La persona recibe un correo, crea su contraseña y entra con su rol.
- **Olvidé mi contraseña**: en el acceso → *¿Olvidaste tu contraseña?* → correo → enlace (abrirlo en el mismo
  navegador) → nueva contraseña (mínimo 10) → volver a entrar.
- **Asignar ubicaciones / cambiar rol / desactivar**: Configuración → *Gestionar acceso*. Desactivar quita el acceso
  sin borrar la cuenta ni el historial.
- **Administrador real o segundo admin**: procedimiento protegido por SQL del propietario (`docs/SECURITY.md`
  §Administradores). El panel no crea administradores.
- El correo integrado de Supabase solo entrega a direcciones del equipo; para invitar a cualquiera, configurar SMTP.
- Las cuentas `*@mor-commerce.test` son exclusivamente de desarrollo (suites de prueba), no usuarios reales de MÓR.

## Qué todavía NO está implementado

- Costo puesto / landed cost, costo promedio y margen (Fase 3C).
- Ventas reales (POS), transferencias y devoluciones (Fase 4).
- Fotografías reales, productos, textos y políticas definitivas (el logo oficial y el contacto confirmado ya están integrados; ver `docs/BRAND.md`).
- Checkout online, pagos, CFDI, paqueterías.

## Estructura principal

```
docs/            MOR-PLAN (plan maestro), BRAND, ARCHITECTURE, DATA-MODEL, TASKS
public/brand/    Logos oficiales usados por la web
references/      Referencias internas de marca (PDFs, tokens, monogramas en propuesta); no públicas
src/app/         Rutas: (store)/ web pública · panel/ panel privado · globals.css tokens
src/components/  ui/ primitivas · store/ web · panel/ shell, vistas y POS
src/config/      sitio, marca/logo, modo demo, navegación del panel
src/data/        categorías y ubicaciones reales · demo/ datos de prueba
src/lib/         acceso a datos, permisos, formato (MXN, fechas, SKU)
src/types/       modelo de dominio + tipos de la base (database.types.ts)
src/proxy.ts     refresco de sesión de Supabase en /panel
supabase/        config.toml local + migraciones versionadas
scripts/dev/     scripts de desarrollo (usuarios de prueba)
tests/rls/       pruebas de seguridad directas contra Supabase
```

Detalle en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Progreso en [`docs/TASKS.md`](docs/TASKS.md).
