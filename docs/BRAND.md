# MÓR — Identidad visual en la plataforma

Fuentes oficiales (en orden de consulta):

1. `references/brand/pdf/brand-kit.pdf` — manual de marca (5 págs., 2026-10-02).
2. `references/brand/web/brand-tokens.json` — paleta, tipografías, contacto confirmado, estado del monograma.
3. `references/brand/web/README-CLAUDE.md` — instrucciones del paquete para desarrollo.
4. `references/brand/pdf/prueba-diseno.pdf` — ficha de producto aprobada (1 pág.).
5. `references/brand/pdf/catalogo-mor.pdf` — catálogo maestro aprobado (6 págs.).
6. `docs/MOR-PLAN.md §2` — plan maestro.
7. Decisiones del propietario del 2026-10-02 (ver “Decisiones de identidad” al final).

Implementación: tokens en [`src/app/globals.css`](../src/app/globals.css) y activos en
[`src/config/brand.ts`](../src/config/brand.ts) (punto único de configuración).

> Los PDF de ficha y catálogo son vistas rasterizadas de Canva con capa de texto, no exportaciones
> nativas ni archivos de imprenta. Los campos entre corchetes son espacios por completar y las
> fotografías de muestra **no** representan inventario.

## Activos oficiales

```
public/brand/                 ← PÚBLICO: solo lo que necesita el navegador
  logos/
    MÓR · Logo negro · Transparente.png    1536×1024 RGBA  → LOGO PRINCIPAL (fondos claros) — canónico
    MÓR · Logo blanco · Transparente.png   1536×1024 RGBA  → fondos oscuros (negro / vino)
    MÓR_Aplicacion_Marfil.png              1536×1024 RGB   → variante compacta sobre marfil (referencia, no se usa)
    MÓR_Aplicacion_Vino.png                1536×1024 RGB   → variante compacta sobre vino (referencia, no se usa)

references/brand/             ← INTERNO: fuera de public/, no se sirve por URL
  pdf/
    brand-kit.pdf                          manual de marca
    prueba-diseno.pdf                      ficha de producto aprobada
    catalogo-mor.pdf                       catálogo maestro (6 págs.)
    MOR-Tarjeta-Prueba-100-por-ciento.pdf  prueba de impresión de tarjeta 90×55 mm (no listado en el README)
  web/
    README-CLAUDE.md, brand-tokens.json    paquete de referencias para desarrollo
  monograms/
    mor-monogram-black.svg / -white.svg / -wine.svg   Propuesta pendiente de aprobación
```

| Uso | Archivo | Config |
|---|---|---|
| Logo principal (marfil/blanco) | `MÓR · Logo negro · Transparente.png` | `brandLogos.primary` |
| Logo sobre negro o vino | `MÓR · Logo blanco · Transparente.png` | `brandLogos.light` |
| Logo vino | **No existe variante oficial** | `brandLogos.wine = null` |
| Monogramas — **Propuesta pendiente de aprobación** | `references/brand/monograms/mor-monogram-{black,white,wine}.svg` | `brandMonograms` (`approved: false`) |
| Variante compacta (con fondo) | `MÓR_Aplicacion_{Marfil,Vino}.png` | `brandApplications` (no se usa en UI) |

La asignación negro/blanco sigue al Brand Kit, pág. 3 (“Logo negro original” / “Logo blanco original”)
y fue **confirmada por el propietario**: el logo negro espaciado es el principal; coincide con el catálogo maestro.
La composición compacta (aplicaciones) se conserva como variante disponible, pero no sustituye al principal
mientras no exista documentación que la declare canónica. No se reconstruye ninguna variante.

### Cómo se muestra el logo

`<Logo tone="dark" | "light" size="xs|sm|md|lg" />` (`src/components/ui/logo.tsx`):

- Usa el PNG original con `next/image` (optimizado a WebP/AVIF en el tamaño necesario). El archivo no se modifica.
- Los PNG tienen mucho margen transparente; `crop` en `brand.ts` (medido sobre el canal alfa) indica el área
  visible y el componente la muestra conservando la proporción exacta (negro 1254×555 ≈ 2.26:1;
  blanco 1111×642 ≈ 1.73:1). No se deforma ni se recorta ningún trazo.
- Alturas: `xs` 28px (barra móvil del panel), `sm` 36px (header web, sidebar panel), `md` 48px (404, Fase 2), `lg` 80px (footer).
- Ubicaciones actuales: header y menú móvil (negro), footer (blanco sobre negro), sidebar del panel (blanco sobre negro),
  barra superior móvil del panel (negro), pantalla “Panel privado / Fase 2” (negro), 404 (negro).

### Reglas de uso

- Fondo marfil o blanco → logo negro. Fondo negro o vino → logo blanco.
- No reconstruir el logo con texto, no deformarlo, no añadir efectos, no cambiar trazos (Brand Kit pág. 3).
- Conservar espacio libre alrededor del logo.
- No hay logo dorado ni vino oficial: no colorear el logo.
- **Monogramas: Propuesta pendiente de aprobación.** No son activos oficiales aprobados. No se usan en favicon,
  navbar, panel, footer, metadata ni icono de app. Se conservan fuera de `public/` para una posible aprobación futura.
  Si se aprueban: copiar el SVG a `public/brand/` o `src/app/icon.svg`, cambiar `brandMonograms.approved` y documentarlo.
- Favicon: se eliminó el `favicon.ico` por defecto de Next.js (no era de MÓR). Hasta aprobar el monograma no hay favicon.

## Nombre

- Siempre **MÓR**, con acento, en todo texto visible.
- `MOR` solo en código, variables, carpetas, SKU (`MOR-A001-G-T7`) y nombres técnicos.

## Color

Coinciden plan, Brand Kit y `brand-tokens.json`:

| Token | Valor | Brand Kit | Utilidad | Uso |
|---|---|---|---|---|
| `ivory` | `#E7E6E4` | Gris claro — fondo principal | `bg-ivory` | Fondo de la web |
| `ink` | `#000000` | Negro — texto y logo | `text-ink`, `bg-ink` | Texto, precios, footer, sidebar del panel |
| `wine` | `#5E1F2D` | Vino — campaña y énfasis | `bg-wine`, `text-wine` | Acciones principales, bloques de campaña, líneas finas de separación, precio en ficha |
| `gold` | `#D4AF37` | Dorado — acento pequeño | `bg-gold`, `text-gold` | Detalles puntuales (filete sobre vino, etiqueta demo sobre negro) |

Derivados funcionales (no son colores de marca nuevos): `ivory-soft #F2F1EF`, `surface #FAFAF9`,
`wine-deep #4A1824`, `ink-soft #1A1A1A`, estados `success/warning/danger/info`.

Reglas:

- **Dorado**: acento; no representa un acabado metálico ni debe dominar (Brand Kit pág. 2). Nunca como texto sobre marfil.
- **Línea vino como separación fina** (Brand Kit pág. 4): encabezados de sección y listas de datos.
- Botones principales vino o negro; secundarios contorno negro. Sin gradientes.
- Estados siempre con texto/ícono, nunca solo color. Sin hex en componentes.
- Evitar estética beige genérica y apariencia de lujo exagerado (Brand Kit pág. 1).

## Tipografía

| Rol | Fuente | Token | Uso (Brand Kit pág. 2) |
|---|---|---|---|
| Titulares | Cormorant Garamond | `font-display` | Titulares, nombres de colección, mensajes editoriales, precio en ficha |
| Datos | Montserrat | `font-sans` | Datos, navegación, contactos, texto de lectura, formularios, tablas |

- `next/font/google` (OFL, mismas familias que cita el README).
- No resolver la composición con tipografía diminuta. Formularios móviles ≥ 16px.

## Frases oficiales en uso

Tomadas del Brand Kit y del catálogo (no inventadas):

| Frase | Fuente | Dónde |
|---|---|---|
| Haz que el look sea tuyo. | Catálogo (portada, contacto) | Hero, footer, `/contacto` |
| Una pieza. Mucha personalidad. | Brand Kit pág. 2 | Subtítulo del hero, meta description |
| Encuentra tu próxima pieza. | Catálogo (índice) | Sección “Explora” |
| Combina a tu manera. | Catálogo (índice) | Bloque editorial |
| Escríbenos con el nombre o SKU. | Catálogo (contacto) | CTA de contacto, `/contacto` |

Texto todavía provisional (marcado en demo): párrafo bajo “Combina a tu manera.” y textos de estado de colección.

## Contacto confirmado

Brand Kit pág. 5 y `brand-tokens.json`: web `morjoyeria.com`, Instagram `@morjoyeria.mx`,
WhatsApp `+52 1 782 196 4154` (`wa.me/5217821964154`), Facebook “MÓR”. Configurado en `src/config/site.ts`.
Correo y ciudad no confirmados → “Por confirmar”.

## Composición (traducción del catálogo a web)

- Logo arriba, titulares en Cormorant con mucho aire, datos breves en Montserrat, línea vino fina como separador.
- Bloques de campaña sobre vino; producto protagonista sobre gris claro.
- Ficha de producto: precio en Cormorant vino con “MXN”; campos SKU · Material · Acabado · Medidas/talla.
- Fotografía de producto **4:5** en web (decisión del propietario; ver abajo).
- No se copian las páginas del PDF literalmente: se conserva la intención en un layout responsive.

## Fotografía y marcadores

- `ProductImage` (`src/components/ui/image-placeholder.tsx`): sin `src` muestra “Fotografía pendiente”
  con una línea vino fina; ya no usa el texto “MÓR” como marca provisional.
- No se extraen fotos de los PDF: son muestras, no inventario.

## Datos de prueba

Etiqueta negra/oro **“Datos de prueba”**; panel con franja vino **“MODO DEMO — DATOS DE PRUEBA”**.

## Responsive

Mobile-first. Verificado en 360, 390 y 1366–1440 px. POS diseñado para teléfono. Objetivos táctiles ≥ 44px.

## Decisiones de identidad (propietario, 2026-10-02)

| # | Tema | Decisión |
|---|---|---|
| 1 | Monogramas M | **Propuesta pendiente de aprobación.** `approved: false`. Sin uso en la interfaz ni en metadata. Archivos conservados en `references/brand/monograms/` |
| 2 | Logo negro canónico | `MÓR · Logo negro · Transparente.png` (espaciado, “Logo negro original” del Brand Kit) es el principal sobre fondos claros. Logo blanco sobre vino/negro. La composición compacta queda como variante disponible, sin sustituir al principal |
| 3 | Referencias internas | PDFs, README y tokens JSON fuera de `public/`, en `references/brand/`. En `public/brand/` solo quedan logos |
| 4 | Proporción de fotografía | Producto **4:5** en la web. El encuadre casi cuadrado del catálogo impreso es referencia editorial, no obligación para la interfaz |
| 5 | Contacto | Se muestran los datos confirmados en Brand Kit y `brand-tokens.json` (WhatsApp, Instagram, Facebook, web). Correo y ciudad: pendientes |

## Pendientes de marca

| Tema | Estado |
|---|---|
| Logo en SVG / vectorial | No existe; se usa el PNG original optimizado con `next/image` |
| Logo vino | No existe variante oficial (`brandLogos.wine = null`) |
| Aprobación de monogramas / favicon | Pendiente del propietario |
| Nombre del fondo `#E7E6E4` | “Marfil” en el plan, “Gris claro” en el Brand Kit; mismo valor, token `ivory` |
