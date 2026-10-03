# MÓR Commerce · Plan de desarrollo con Claude Code

Fecha: 2 de octubre de 2026 · Versión 1

## 1. Resultado que vamos a construir

Una plataforma para MÓR con una web pública en `morjoyeria.com` y acceso privado en `morjoyeria.com/panel`. La web, el punto de venta y el inventario compartirán el catálogo y las variantes de producto. Operación en español, moneda MXN y fechas visibles en America/Mexico_City.

Usuarios iniciales: Kunio y su esposa. Preparada desde el primer esquema para vendedores en Puebla y Xalapa, cada uno con inventario y permisos asignados. No se requieren locales físicos: las ubicaciones pueden ser bodegas o producto bajo custodia de un vendedor.

Se puede construir y revisar toda la interfaz antes de recibir fotografías e inventario reales. La puesta en operación requiere conectar la base de datos, cargar existencias verificadas y completar las pruebas de permisos e inventario.

La primera versión operativa incluye catálogo interno, proveedores, compras, recepción, inventario por ubicación, venta inmediata, transferencias, cancelaciones/devoluciones controladas y resumen de ventas. El cobro online, comisiones automáticas, CFDI, integración con paqueterías y operación sin internet quedan para fases posteriores.

## 2. Identidad de marca que se conserva

Los archivos de diagnóstico contienen propuestas preliminares. Para este plan se usan los valores documentados posteriormente durante la estandarización de Canva:

| Elemento | Valor | Aplicación |
|---|---|---|
| Marfil | `#E7E6E4` | Fondos y superficies |
| Negro | `#000000` | Texto, precios y contraste |
| Vino profundo | `#5E1F2D` | Acciones principales y acentos editoriales |
| Oro | `#D4AF37` | Detalles moderados |
| Titulares | Cormorant Garamond | Home, categorías y encabezados editoriales |
| Información comercial | Montserrat | Formularios, tablas, precios y navegación |
| Nombre | MÓR | Conservar el acento en la marca visible |

La referencia visual será el Brand Kit, la ficha aprobada en “PRUEBA DISEÑO” y el catálogo maestro aprobado de seis páginas. Antes de cerrar la interfaz, contrastarla con sus exportaciones reales. No rediseñar el logo ni crear otras direcciones visuales. Usar el archivo aprobado; si todavía falta en el proyecto, dejar un marcador temporal identificado para la revisión local.

Crear tokens compartidos de color, tipografía, espacios, bordes, estados y botones. Las escalas de Canva —título 40, encabezado 32, cuerpo 14— son referencias editoriales, no tamaños rígidos para todas las pantallas. Adaptar la web y utilizar cuerpo cómodo de aproximadamente 16 px en formularios de móvil.

Web: editorial, contemporánea, expresiva, sofisticada; espacios amplios y producto protagonista. Panel: la misma marca con mayor densidad, números claros y acciones rápidas. No convertir cada pantalla administrativa en una portada de revista.

Usar vino o negro para botones y texto principal. Reservar oro para detalles donde el contraste sea suficiente. No depender exclusivamente del color para indicar error, éxito o stock bajo.

## 3. Arquitectura propuesta

Objetivo si el proyecto actual lo permite: Next.js con TypeScript para web/panel, Tailwind para los tokens y componentes, Supabase para PostgreSQL, Auth y archivos de producto. Usar versiones estables compatibles con el repositorio y revisar documentación vigente al implementar; no actualizar dependencias mayores sin necesidad.

Primero inspeccionar el proyecto de `morjoyeria.com`: tecnología, rutas, repositorio, hosting, archivos de marca, SEO y cómo se publica. No asumir que ya usa Next.js ni que el código está disponible. Si requiere migración, documentar el motivo y construir una versión paralela que preserve rutas útiles y prepare redirecciones.

Crear una rama de trabajo y conservar el sitio actual durante el desarrollo. Preparar un despliegue de prueba antes de reemplazarlo. El hosting de la web y Supabase son servicios diferentes; confirmar compatibilidad y costos del proveedor actual. No prometer que toda la operación será gratuita.

La aplicación privada necesita internet en v1. Si falla una operación, mostrar el error y permitir un reintento seguro; no mostrar una venta como registrada hasta recibir confirmación del servidor.

## 4. Web y espacios para contenido pendiente

| Ruta | Contenido inicial |
|---|---|
| `/` | Hero, categorías, selección de colección, presentación breve, compra/contacto y footer |
| `/colecciones` | Colecciones y estados vacíos cuando no haya contenido publicado |
| `/categoria/[slug]` | Anillos, Aretes, Collares y Pulseras; filtros básicos |
| `/producto/[slug]` | Galería, nombre, variante, precio, material, medidas, cuidados y disponibilidad |
| `/cuidados` | Estructura editable; texto sujeto al material verificado |
| `/envios` | Estructura para cobertura, tarifas y plazos confirmados |
| `/cambios` | Estructura para política comercial revisada |
| `/contacto` | Datos reales de contacto y acceso a WhatsApp cuando esté configurado |
| `/panel` | Entrada al sistema privado; redirige a acceso si no hay sesión |

Hero inicial sugerido: “Haz que el look sea tuyo.” El subtítulo debe describir joyería seleccionada con personalidad sin afirmar fabricación propia ni materiales todavía no documentados.

Marcadores de imagen con proporciones reservadas: producto 4:5 y composición editorial adaptable. Al cargar una fotografía real, sustituir el marcador sin rehacer el componente. Usar controles del panel para subir, ordenar y eliminar imágenes autorizadas.

Datos pendientes:

- Foto: marcador diseñado con la marca; sin fotos ajenas ni imágenes que simulen productos existentes.
- Precio: “Precio por confirmar” en la revisión privada; no usar $0 como precio de venta.
- Material, acabado y medidas: campos vacíos, no afirmaciones inventadas.
- Disponibilidad: desconocida mientras no se hayan registrado existencias.
- Producto incompleto: borrador, excluido del catálogo público.
- Sitio público sin productos: presentación de la nueva colección y contacto real; sin tarjetas ficticias ni botón de compra activo.

El modo demo será exclusivo de desarrollo/revisión y mostrará “Datos de prueba”. Los datos de prueba pueden existir para probar el POS, pero no deben publicarse ni mezclarse con la operación real.

Publicación de producto: nombre, categoría, SKU de variante, precio válido, imagen principal y datos comerciales mínimos completos. Las afirmaciones de acero 316L, PVD 18K, resistencia al agua o hipoalergenicidad requieren documentación por referencia. No importar automáticamente políticas, precios de envío o condiciones antiguas del diagnóstico.

Inicialmente la web puede ofrecer consulta por WhatsApp para productos publicados, mientras el POS registra las ventas. El checkout online será una fase posterior.

## 5. Panel privado y permisos

| Función | Kunio / administrador | Esposa / operación | Vendedor asignado |
|---|---|---|---|
| Catálogo y precios | Gestionar | Consultar | Consultar productos activos |
| Inventario | Todas las ubicaciones | Poza Rica | Ubicaciones asignadas |
| Registrar ventas | Todas | Poza Rica | Ubicaciones asignadas |
| Consultar ventas | Todas | Poza Rica | Propias |
| Costos y margen | Sí | No, inicialmente | No |
| Compras y ajustes | Sí | Recepciones autorizadas | No |
| Transferencias | Crear y despachar | Despachar/recibir autorizadas | Recibir las destinadas a su ubicación |
| Cancelar/devolver | Autorizar | Solicitar | Solicitar |
| Usuarios y permisos | Sí | No | No |

Esta es la configuración inicial propuesta, editable por Kunio. La esposa puede recibir permisos de administración si se decide; no requiere modificar el esquema.

Acceso por invitación, sin registro público de vendedores. Cada persona tiene cuenta propia. Desactivar un usuario revoca acceso, pero conserva sus ventas e historial. Los usuarios no pueden cambiar su propio rol o ubicación.

Pantallas principales: Inicio, Nueva venta, Ventas, Productos, Inventario, Compras, Transferencias y Configuración. Mostrar únicamente las acciones autorizadas. En móvil, priorizar Nueva venta, buscar producto, cantidad, cobro y recepción de paquetes.

## 6. Modelo de datos mínimo

| Grupo | Entidades y datos clave |
|---|---|
| Usuarios | Perfil ligado a Auth, roles, asignaciones a ubicaciones, estado activo |
| Ubicaciones | Poza Rica, Puebla, Xalapa; tipo bodega/custodia; activas |
| Catálogo | Productos, categorías, colecciones, variantes, fotos |
| Variantes | SKU único, color/acabado, talla, precio y stock mínimo por ubicación |
| Proveedores | Identidad, contacto, URL y relación variante ↔ SKU del proveedor |
| Compras | Encabezado, líneas, gastos, moneda, tipo de cambio registrado y recepciones |
| Inventario | Saldos por variante/ubicación, movimientos, reservas y existencias en tránsito |
| Ventas | Vendedor, ubicación, canal, líneas, descuentos, pagos y estado |
| Transferencias | Origen, destino, líneas, despacho, recepciones y discrepancias |
| Clientes | Opcionales en venta inmediata; acceso limitado a registros autorizados |
| Auditoría | Autor, fecha, operación y referencia del documento |

Ejemplo: `MOR-A001-G-T7` identifica una variante de anillo, acabado dorado, talla 7. Cada variante vendible necesita SKU propio; “Anillo dorado” no es identificador. En aretes, definir la unidad de inventario como par cuando el producto se venda por par, no como dos unidades.

Los costos de compra y valores usados para margen deben estar protegidos en tablas/esquema separados del catálogo público y de las consultas del vendedor.

## 7. Reglas que Claude debe implementar

### Compras y costo

Crear una orden no aumenta stock. Solo una recepción confirmada agrega unidades a la ubicación correspondiente. Permitir recepciones parciales y registrar piezas dañadas por separado.

Costo puesto en México = mercancía + gastos atribuibles de envío/importación/comisiones. Registrar todos los importes en MXN, conservando divisa y tipo de cambio usados cuando haya compra internacional. Repartir gastos comunes proporcionalmente al valor de las líneas como regla inicial y guardar el reparto. El total asignado debe coincidir con los gastos, incluyendo ajuste de redondeo.

Usar costo promedio ponderado móvil por variante como criterio administrativo inicial. Las transferencias conservan costo y no producen utilidad. Cada línea de venta guarda el costo vigente al confirmarse: una compra posterior no debe cambiar el margen histórico. Si falta costo, señalar margen pendiente en vez de tratarlo como costo cero. Estos reportes son de gestión, no contabilidad fiscal.

### Existencias y venta inmediata

Disponible = existencia vendible − reservas activas. Separar disponible, reservado, tránsito y dañado. En v1, una venta en borrador no reserva ni descuenta stock; al confirmarla se descuenta del inventario asignado.

Confirmar venta es una transacción: validar identidad/permisos, ubicación, líneas, cantidades, precio/descuento autorizado y stock; bloquear los saldos afectados; crear venta/líneas/movimientos y actualizar existencias juntos. Si cualquier paso falla, no guardar una parte de la venta.

La base debe impedir saldos negativos. Dos solicitudes simultáneas por la última pieza permiten solo una venta. Un doble toque o reintento usa una clave de idempotencia y no duplica la operación. El importe, vendedor, ubicación y costo se verifican en servidor, no se aceptan ciegamente del navegador.

Usar decimal fijo o centavos enteros para dinero. Registrar fecha UTC y mostrar/reportar periodos con zona America/Mexico_City.

Separar venta, cobro y entrega. Método de pago no demuestra pago: registrar efectivo/transferencia/terminal/link y estado confirmado. V1 registra ventas inmediatas con pago completo; pedidos pendientes y reservas pueden añadirse después con reglas explícitas de vencimiento/liberación. No capturar tarjetas ni integrar cobros todavía.

### Transferencias

Estados: borrador → despachada/en tránsito → recepción parcial o completa. En borrador no mueve unidades; validar y descontar origen al despachar. Desde ese momento el producto pertenece a tránsito hasta que se recibe.

Ejemplo con 20 unidades: despachar 5 de Poza Rica a Puebla deja 15 disponibles en origen y 5 en tránsito. La existencia física global sigue siendo 20. Al recibir las 5: origen 15, destino 5, tránsito 0.

Recepción solo por personal autorizado en destino o administrador. Recibir por cantidad efectivamente llegada. Si llega una pieza dañada, clasificarla fuera del disponible; si falta una, conservar la discrepancia abierta y resolverla mediante operación autorizada y auditada. Repetir confirmación no duplica entrada.

Cancelar un borrador es simple; una transferencia despachada requiere un movimiento de retorno o resolución de incidencia, no borrar el documento o restaurar stock sin evidencia.

### Devoluciones y ajustes

No borrar ventas confirmadas. Registrar cancelación/devolución con referencia original, responsable y motivo. No devolver más unidades que las vendidas menos devoluciones previas. Restituir inventario únicamente cuando haya retorno físico aceptado; mercancía dañada va a existencias no vendibles. Registrar devolución de dinero por separado.

Ajustar stock exige motivo y permiso de administrador. Cargar inventario inicial mediante movimientos de apertura, después de conteo físico. Los saldos deben poder reconciliarse con el historial; no editar una cifra manualmente sin movimiento.

### Seguridad

Supabase Auth para identidad; RLS y permisos SQL para limitar filas por ubicación y propietario. RLS filtra filas, no oculta por sí sola columnas de costo. Proteger costos y márgenes en entidades separadas con acceso administrativo; revisar vistas, exportaciones y respuestas de las funciones.

La tienda pública lee únicamente una proyección de productos publicados, precios y disponibilidad vendible que se decida mostrar. No expone vendedores, clientes, compras, costos, stock en tránsito ni ubicación de familiares.

Todas las escrituras críticas se ejecutan mediante operaciones autorizadas en servidor/base de datos. No dar al cliente permisos para editar directamente saldos, movimientos ni roles. Si se usan funciones privilegiadas, restringir ejecución, validar actor/permisos y fijar un search_path seguro.

No exponer claves secretas/service_role en el navegador. Verificar sesión en servidor y aplicar las mismas reglas a consultas, mutaciones y descargas. Mantener archivos privados separados de las fotografías públicas. Rutas del panel fuera del sitemap y con noindex, además de autenticación real.

## 8. Secuencia de trabajo con entregables verificables

| Fase | Trabajo | Se considera terminada cuando |
|---|---|---|
| 0. Preparación | Inspección del proyecto, rama, activos de marca, documentación y decisiones técnicas | Se sabe qué conservar, qué adaptar y cómo ejecutar el proyecto sin tocar producción |
| 1. Diseño y web | Tokens MÓR, componentes, Home/categorías/ficha con marcadores, shell de panel y POS demo | Funciona la navegación en móvil/escritorio, marca consistente y demo claramente separado |
| 2. Base y acceso | Migraciones, Auth, roles, ubicaciones, RLS, permisos, fotos y CRUD de catálogo | Tres usuarios de prueba demuestran acceso permitido y denegado; datos públicos limitados |
| 3. Compras/inventario | Compra, recepción parcial, costo, movimientos, existencias y ajuste autorizado | Orden sin recibir no crea stock; recepción no se duplica; costo repartido concilia |
| 4. Venta/transferencia | POS real, transacciones, pagos registrados, envío entre ubicaciones, retorno/cancelación | Concurrencia no produce sobreventa, reintentos no duplican y stock global concilia |
| 5. Resumen y operación | Reportes, CSV, carga inicial, publicación controlada y ensayo familiar | Se completa el recorrido recepción → transferencia → venta → devolución con datos de prueba |
| 6. Puesta en marcha | Entorno real, usuarios reales, backup/restauración probados, fotos/datos aprobados y despliegue | Las existencias iniciales coinciden con conteo; se verifica dominio/acceso; no hay demo público |

Trabajar una fase por vez. Cada fase termina con cambios, capturas relevantes, pruebas ejecutadas, pendientes y el siguiente paso concreto. No marcar como probado lo que no se ejecutó. No estimar plazo total hasta revisar el repositorio y resolver la adaptación del sitio actual.

Resumen inicial del administrador: ventas netas de productos, cobros, devoluciones, unidades, ticket promedio y margen bruto administrativo. Excluir envío cobrado de ventas de mercancía y distinguirlo en los reportes. Margen bruto no equivale a utilidad neta: empaques, publicidad, comisiones y otros gastos requieren reporte adicional. El vendedor ve sus ventas y stock autorizado sin costos.

## 9. Pruebas de aceptación del negocio

1. Crear una variante y recibir 20 unidades en Poza Rica; una orden aún no recibida no altera stock.
2. Despachar 5 a Puebla y 5 a Xalapa: 10 en Poza Rica, 10 en tránsito y 20 globales.
3. Confirmar recepciones: 10/5/5 disponibles y tránsito cero.
4. Vender 2 en Puebla: 10/3/5 y 18 globales, con vendedor y costo histórico correctos.
5. Repetir el envío de la misma venta: permanece una sola venta y stock 3 en Puebla.
6. Intentar vender simultáneamente la última unidad: una operación tiene éxito y la otra recibe stock insuficiente.
7. Intentar acceder desde Puebla a costos, ventas ajenas, clientes ajenos, compras y stock de Xalapa mediante consulta directa: acceso rechazado o sin filas, según la política.
8. Intentar elevar rol o editar un saldo desde el navegador: operación rechazada.
9. Devolver una unidad físicamente aceptada: Puebla vuelve a 4; registrar por separado el reembolso. Repetir no duplica.
10. Cambiar costo de una compra nueva: margen de la venta histórica se conserva.
11. Leer la web sin sesión: solo productos publicados; los borradores no aparecen y sus datos privados no se filtran.
12. Probar móvil de 360–390 px, desktop, navegación por teclado, formularios, errores de red y recuperación de sesión.
13. Ejecutar build/typecheck/lint disponibles y pruebas relevantes de base/permisos y operaciones de stock. Probar restauración de respaldo antes de depender del sistema.

## 10. Cómo empezar en Claude Code

Abrir el proyecto actual de la web en Claude Code. Si no está disponible, abrir una carpeta vacía `mor-commerce` para crear un proyecto paralelo. Colocar este plan como `docs/MOR-PLAN.md`, los logos aprobados en una carpeta de assets y exportaciones de la ficha/catálogo en una carpeta de referencias.

Con tu laptop, comenzar por fase 0–1 y mantener servicios pesados apagados mientras se revisa la interfaz. Las pruebas locales de Supabase pueden requerir Docker: si no están disponibles, documentarlo y preparar una base separada de desarrollo para ejecutar las pruebas; no usar datos ni base de producción como sustituto.

No pegar claves secretas en conversaciones. Configurarlas localmente o en las variables privadas del hosting. Preparar `.env.example` sin valores y documentar qué variable necesita cada entorno.

### Prompt de arranque — copiar en Claude Code

```text
Vamos a desarrollar MÓR Commerce usando el documento docs/MOR-PLAN.md como especificación. Lee el documento completo y las instrucciones del repositorio antes de editar. Si todavía no existe ese archivo, localiza el plan adjunto o indica exactamente dónde colocarlo.

Contexto: joyería MÓR; web pública morjoyeria.com y panel privado /panel con una sola base de productos/inventario. Kunio administra; su esposa vende y opera en Poza Rica. El esquema debe admitir vendedores con inventario propio en Puebla y Xalapa. Estamos preparando la marca y aún faltan fotografías y datos reales de producto.

Primero inspecciona el proyecto: stack, rutas, dependencias, hosting, repositorio, contenido actual y activos de marca. Conserva cambios existentes del usuario. Crea una rama si hay git. Si no hay código de la web, inicia un proyecto paralelo mor-commerce y registra que la migración del sitio actual sigue pendiente. No asumas que has auditado o modificado la web publicada.

Objetivo de este turno: completar únicamente fases 0 y 1. Haz el trabajo, no te limites a proponerlo. No crees cuentas externas, apliques cambios a producción ni sustituyas el dominio durante esta fase.

Brand aprobado: marfil #E7E6E4, negro #000000, vino #5E1F2D y oro #D4AF37. Cormorant Garamond para titulares y Montserrat para información comercial. Conservar MÓR y su acento. Usar logo original aprobado sin rediseñarlo. Si falta el archivo, deja marcador identificado en revisión local. No usar colores preliminares del diagnóstico ni inventar otra dirección visual.

Produce docs/BRAND.md, docs/ARCHITECTURE.md, docs/DATA-MODEL.md y docs/TASKS.md. Define tokens compartidos y componentes para web/panel. Implementa la nueva Home, categorías, plantilla de producto y las estructuras de cuidados/envíos/cambios/contacto. Reserva proporciones de fotografías con marcadores reemplazables y usa campos pendientes sin inventar precios, materiales, políticas o stock.

Construye el shell de /panel, navegación móvil/escritorio y pantalla de nueva venta en demo local con aviso Datos de prueba. Separar claramente demo de producción. La navegación y acciones de demostración deben funcionar como demo; una operación no implementada no debe mostrar éxito real. No publique productos ficticios ni habilites compra real.

Objetivo técnico si el proyecto lo permite: Next.js + TypeScript + Tailwind, preparado para Supabase PostgreSQL/Auth/Storage. Si la web usa otro stack, decide la adaptación mínima sustentada en la inspección y documenta cualquier migración necesaria. Mantén versiones compatibles, sin actualizaciones mayores gratuitas.

Prepara modelos y contratos para variantes, ubicaciones, compras, recepciones, movimientos, ventas y transferencias según el plan. Todavía no implementes operaciones reales de dinero o stock. Las siguientes fases necesitan transacciones, idempotencia, seguridad por ubicación y costos protegidos: no sustituyas esos requisitos por filtros visuales ni localStorage.

Verifica navegación, responsive, legibilidad, accesibilidad básica y build/typecheck/lint que tenga el proyecto. Corrige lo que falle. Entrega un resumen de archivos cambiados, cómo ejecutar y revisar la app, capturas o evidencia disponible, pruebas realmente ejecutadas y pendientes concretos para fase 2. Si falta un activo, avanza con lo independiente y registra lo pendiente. No declares aplicada la identidad a la web publicada: esta fase es una versión de trabajo.
```

### Prompts para continuar por fase

**Fase 2**

```text
Lee docs/MOR-PLAN.md y el estado de docs/TASKS.md. Implementa solo fase 2: esquema/migraciones, Supabase Auth, usuarios invitados, permisos por rol/ubicación, catálogo/variantes/fotos y protección de datos públicos/privados. Separa costos de la información accesible a vendedores. Impide autoasignación de roles. Implementa y ejecuta pruebas de permisos con admin, operación Poza Rica y vendedor Puebla; incluye consultas directas y vistas/RPC/exportaciones. No uses service_role en navegador ni filtros visuales como autorización. Configura un entorno de desarrollo separado con variables privadas; si no hay conexión, no declares pruebas pasadas. Entrega evidencia y actualiza documentación.
```

**Fase 3**

```text
Continúa con fase 3 del plan: proveedores, compras, gastos repartidos, recepciones parciales, costo promedio ponderado, saldos/movimientos y ajuste autorizado. Orden no recibida no crea stock. Operaciones atómicas e idempotentes; sin edición directa de saldos desde cliente. Verifica cantidades y costo total, duplicación de recepción y conciliación del historial. Mantén pruebas de permisos. Documenta resultados reales.
```

**Fase 4**

```text
Implementa fase 4: venta inmediata con pago registrado, validación en servidor, transacción de stock, bloqueos/idempotencia, transferencias con tránsito y recepción parcial, devolución/cancelación con movimientos compensatorios y reembolso separado. Ejecuta los casos 1–10 de aceptación, incluida concurrencia por última unidad. No permitas negativos ni duplicación por reintento. Mantén costo histórico y autorización por ubicación. Entrega evidencia; no simules éxito.
```

**Fase 5**

```text
Implementa fase 5: dashboard por permisos, filtros por periodo/ubicación/vendedor, exportación autorizada, publicación de producto e importación de catálogo/inventario inicial con previsualización y validación. Distingue ventas de mercancía, envío, cobros y margen bruto. No muestres costos a vendedores. Ensaya recorrido completo con datos de prueba y ejecuta todos los criterios aplicables. Prepara instrucciones para operación familiar y pendientes de lanzamiento.
```

**Fase 6**

```text
Prepara fase 6 en entorno de prueba: configuración del hosting vigente, variables, migraciones, cuentas previstas, activos/datos aprobados, backup y restauración, rutas/redirecciones/SEO y checklist operativo. No mezcles seeds/demo con producción. Verifica comportamiento público sin sesión y el panel desde móvil. Presenta la versión concreta revisable y documenta el procedimiento de puesta en marcha y retorno a la versión anterior. No declares producción operativa ni cambies el dominio hasta que corresponda la instrucción de lanzamiento.
```

## 11. Referencias técnicas y límites de este plan

Documentación oficial consultada para orientar implementación:

- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase: Column Level Security](https://supabase.com/docs/guides/database/postgres/column-level-security)
- [Supabase: clientes para autenticación en servidor](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs)

Se abrió morjoyeria.com durante la preparación, pero la consulta no devolvió contenido legible para auditar su diseño o determinar su stack. Este documento es un plan de implementación, no una auditoría visual del sitio actual ni evidencia de cambios ya publicados. La inspección del código y la revisión visual real pertenecen a fase 0.

El plan se basa en los documentos adjuntos, las decisiones de marca recuperadas del trabajo previo y el modelo multiusuario conversado. Faltan el repositorio real, archivos de logo disponibles en el proyecto, hosting y producto verificado para ejecutar y publicar. Esas dependencias no impiden empezar con el diseño y los espacios preparados para contenido.
