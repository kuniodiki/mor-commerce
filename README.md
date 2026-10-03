# MÓR Commerce

Plataforma de la joyería **MÓR**: web pública de la marca, catálogo y panel privado
con punto de venta, inventario por ubicación, compras, transferencias y permisos.

- Web pública prevista: `morjoyeria.com`
- Panel privado previsto: `morjoyeria.com/panel`

> **Estado: versión de trabajo local (Fase 1).** No está publicada, no hay base de datos
> conectada y no se ha modificado el sitio actual ni el dominio.

Especificación principal: [`docs/MOR-PLAN.md`](docs/MOR-PLAN.md).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · lucide-react.
Preparado para Supabase (PostgreSQL, Auth, Storage) en Fase 2.

## Instalar

Requisitos: Node.js ≥ 20.9 y npm.

```bash
npm install
```

Opcional: `cp .env.example .env.local` (no es necesario para la demo local).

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

Control: `NEXT_PUBLIC_DEMO_MODE=true|false`. Sin definir → activo en `dev`, inactivo en `build/start`
(la web muestra estados vacíos y `/panel` indica que el acceso llega en Fase 2).

## Qué todavía NO está conectado

- Base de datos, Supabase Auth/RLS y Storage.
- Inicio de sesión y autorización real (el panel es público en local).
- Ventas, compras, recepciones, transferencias y ajustes persistentes.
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
src/types/       modelo de dominio
```

Detalle en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Progreso en [`docs/TASKS.md`](docs/TASKS.md).
