# MÓR — Identidad visual en la plataforma

Fuente de verdad: `docs/MOR-PLAN.md §2` (valores de la estandarización en Canva).
Implementación: tokens en [`src/app/globals.css`](../src/app/globals.css) (`@theme`) y
[`src/config/brand.ts`](../src/config/brand.ts) para contextos sin CSS.

> Pendiente: contrastar con las exportaciones reales del Brand Kit, la ficha
> “PRUEBA DISEÑO” y el catálogo maestro de seis páginas (no están en el proyecto).

## Nombre

- Siempre **MÓR**, con acento, en todo texto visible.
- `MOR` solo en código, variables, carpetas, SKU (`MOR-A001-G-T7`) y nombres técnicos.

## Color

| Token | Valor | Utilidad Tailwind | Uso |
|---|---|---|---|
| Marfil | `#E7E6E4` | `bg-ivory` | Fondo principal de la web |
| Negro | `#000000` | `text-ink`, `bg-ink` | Texto, precios, secciones de contraste, barra lateral del panel |
| Vino profundo | `#5E1F2D` | `bg-wine`, `text-wine` | Acciones principales, acentos editoriales, estado activo |
| Oro | `#D4AF37` | `bg-gold`, `text-gold` | Detalles mínimos: filetes, separadores, etiqueta demo sobre negro |

Derivados funcionales (no son colores de marca nuevos):

| Token | Valor | Uso |
|---|---|---|
| `ivory-soft` | `#F2F1EF` | Fondo del panel, marcadores de foto, bandas suaves |
| `surface` | `#FAFAF9` | Superficies de trabajo del panel (tablas, ticket) |
| `wine-deep` | `#4A1824` | Hover/pressed de botones vino |
| `ink-soft` | `#1A1A1A` | Superficies elevadas sobre negro |
| `success` / `warning` / `danger` / `info` | ver CSS | Estados del panel |

Reglas:

- **Oro con moderación.** Nunca como texto sobre marfil (contraste insuficiente); sí como filete o sobre negro.
- Botones principales: **vino** (web y panel) o **negro**. Secundarios: contorno negro.
- Sin gradientes.
- Los estados (error, éxito, stock bajo) llevan siempre texto o ícono, nunca solo color.
- Opacidades (`text-ink/60`, `border-ink/10`) en lugar de grises nuevos.
- Prohibido escribir hex en componentes. Si falta un color, se agrega como token y se documenta aquí.

## Tipografía

| Rol | Fuente | Token | Uso |
|---|---|---|---|
| Titulares | Cormorant Garamond (400/500/600 + itálica) | `font-display` | Hero, encabezados, nombres de producto, títulos del panel |
| Información | Montserrat | `font-sans` (por defecto) | Navegación, formularios, precios, tablas, botones |

- Cargadas con `next/font/google` (autohospedadas en build).
- `text-display`: `clamp(2.75rem, 7vw + 0.5rem, 6.5rem)` para el hero.
- `.label-caps`: etiquetas en mayúsculas espaciadas (0.18em).
- Escala Canva (40/32/14) es referencia editorial, no regla rígida.
- Formularios en móvil: **16 px** mínimo (`text-base`) para evitar zoom en iOS.

## Radios, sombras, espacio

- Radios casi nulos: `rounded-xs` (2px) en botones, `rounded-sm/md` en panel.
- Sombra única de panel `shadow-panel` (hairline + sombra suave) y `shadow-sheet` para hojas inferiores.
- Contenedor `container-site`: máx. 84rem, gutter 16px móvil / 40px desde `md`.

## Botones

`src/components/ui/button.tsx` → `Button`, `ButtonLink`, `buttonClasses(variant, size)`.

- Variantes: `primary` (vino), `dark` (negro), `outline`, `outline-light`, `ghost`.
- Tamaños: `sm`, `md`, `lg` (panel, 52px de alto), `lg-caps` (web, mayúsculas espaciadas).
- Acciones no disponibles: deshabilitadas con el texto “Disponible en una siguiente fase”.

## Dirección visual

**Web pública:** editorial, contemporánea, mucho espacio, producto protagonista.
Composición asimétrica, numeración discreta (01–04), filetes finos, secciones a sangre
en negro. Sin rejillas de tarjetas con bordes, sin cajas por todas partes, sin aspecto Shopify.

**Panel:** misma marca con más densidad. Barra lateral negra, superficie clara, números en
`tabular-nums`, búsqueda siempre visible, acciones principales en vino. No es una portada de revista.

## Logo

- **No rediseñar ni inventar isotipo.** Usar solo el archivo aprobado.
- Componente: `src/components/ui/logo.tsx`. Mientras `brandLogo` sea `null` en
  `src/config/brand.ts` muestra el marcador **“LOGO MÓR — ARCHIVO FINAL PENDIENTE”**
  (recuadro punteado + texto, etiqueta “Logo pendiente”). El marcador no es una propuesta de logo.
- Sustitución: copiar el archivo a `public/brand/` (SVG preferente; versión clara y oscura si existen)
  y definir `brandLogo = { src, width, height }`. El layout no cambia.

## Fotografía y marcadores

- Producto en proporción **4:5**. Editorial: 4:5, 3:4 o libre.
- Componente: `ProductImage` (`src/components/ui/image-placeholder.tsx`).
  Sin `src` muestra el marcador MÓR “Fotografía pendiente”; con `src` usa `next/image` sin cambiar el layout.
- Prohibido: fotos de otras marcas, bancos de imágenes que simulen producto, imágenes generadas que parezcan inventario.

## Contenido pendiente

- Precio: “Precio por confirmar” (nunca $0).
- Material, medidas: “Por documentar”.
- Disponibilidad: “Sin existencias registradas”.
- Políticas (cuidados, envíos, cambios): sección con “Contenido pendiente”.
- Contacto: “Por confirmar”.
- Textos de marca provisionales llevan “Texto provisional · pendiente de aprobación” en modo demo.
- Datos ficticios: etiqueta negra/oro **“Datos de prueba”**; panel con franja vino **“MODO DEMO — DATOS DE PRUEBA”**.

## Responsive

Mobile-first. Verificado en 360, 375 y 1366–1440 px. El POS está diseñado para teléfono:
búsqueda grande, filas de 64px, hoja inferior para variantes, barra fija con total,
navegación inferior con “Venta” destacada. Objetivos táctiles ≥ 44px.
