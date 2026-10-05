# MÓR Commerce — Seguridad (Fase 2)

Estado (2026-10-03): migraciones aplicadas al proyecto Supabase de **desarrollo** `nrrtcktcdvdmfwocoldb`.
`npm run test:rls` contra esa base: **60/60**; `npm run test:panel` (lo que llega al navegador): **21/21**.

## Principios

1. **La base decide.** RLS + grants + funciones en servidor son la autorización. Ocultar botones es solo comodidad.
2. **Mínimo privilegio.** Supabase concede por defecto privilegios amplios en `public`; las migraciones los
   **revocan** a `anon` y `authenticated` y otorgan solo lo necesario, tabla por tabla.
3. **Datos sensibles fuera de la Data API.** Costos en el esquema `private` (no expuesto). Acceso solo vía RPC admin.
4. **Sin escritura directa de autorización.** Rol, estado activo y ubicaciones solo cambian con funciones `admin_*`.
5. **Claves.** El navegador solo recibe la *publishable key*. La *secret key* existe únicamente en servidor
   (`src/lib/supabase/admin.ts`, protegido con `server-only`) y en scripts locales de desarrollo.

## Roles

| Rol (DB) | UI | Alcance |
|---|---|---|
| `admin` | Administrador | Todo. Ubicaciones: todas (sin necesidad de filas en `user_locations`) |
| `operation` | Operación | **Gestiona el catálogo** (productos, variantes, SKU, precio de venta, fotos, publicación); ubicaciones asignadas; sin costos/margen, usuarios, roles ni ubicaciones |
| `seller` | Vendedor | Catálogo activo; ubicaciones asignadas; sin costos, compras, usuarios ni datos ajenos |

Un perfil con `active = false` no tiene acceso interno aunque su cuenta Auth exista: todas las funciones de
autorización exigen perfil activo, y la app cierra la sesión al intentar entrar.

## Funciones de autorización (`private`, SECURITY DEFINER, `search_path = ''`)

| Función | Devuelve |
|---|---|
| `private.current_app_role()` | Rol del usuario actual si su perfil está activo; si no, `null` |
| `private.is_admin()` | `true` si es admin activo |
| `private.is_staff()` | `true` si es cualquier rol activo |
| `private.has_location(id)` | admin, o fila en `user_locations` con perfil activo |
| `private.can_manage_catalog()` | admin u operation activos (gestión de catálogo) |

`authenticated` tiene `USAGE` sobre `private` y `EXECUTE` solo sobre estas cuatro funciones (para evaluar políticas).
No tiene privilegios sobre tablas de `private`. `private` no está en los esquemas expuestos por la API.

## Matriz por tabla

`—` = sin acceso (sin grant y/o sin política). “propio” = fila del propio usuario.

| Tabla | Operación | anon | seller | operation | admin |
|---|---|---|---|---|---|
| `profiles` | SELECT | — | propio | propio | todos |
| | INSERT / UPDATE / DELETE | — | — | — | — (solo RPC `admin_update_profile`; alta vía trigger de Auth) |
| `locations` | SELECT | — | asignadas | asignadas | todas |
| | INSERT / UPDATE | — | — | — | sí |
| | DELETE | — | — | — | — (se desactiva) |
| `user_locations` | SELECT | — | propias | propias | todas |
| | INSERT / UPDATE / DELETE | — | — | — | — (solo RPC `admin_set_user_locations`) |
| `categories` | SELECT | activas | activas | activas | todas |
| | INSERT / UPDATE | — | — | — | sí |
| | DELETE | — | — | — | — (se desactiva) |
| `collections` | SELECT | publicadas | todas | todas | todas |
| | INSERT / UPDATE / DELETE | — | — | — | sí |
| `products` | SELECT | publicados y activos | activos | **todos** | todos |
| | INSERT / UPDATE | — | — | **sí** | sí (reglas de publicación por trigger) |
| | DELETE | — | — | — | solo `draft` (lo demás se archiva) |
| `product_variants` | SELECT | activas de publicados | activas de productos activos | **todas** | todas |
| | INSERT / UPDATE | — | — | **sí** | sí |
| | DELETE | — | — | — (se desactiva) | sí |
| `product_images` | SELECT | de publicados | de productos activos | **todas** | todas |
| | INSERT / UPDATE / DELETE | — | — | **sí** | sí |
| `private.variant_costs` | cualquiera | — | — | — | solo RPC `admin_list_variant_costs` / `admin_set_variant_cost` |

Funciones RPC (`public`, SECURITY DEFINER, `EXECUTE` revocado a `anon` y `public`):

| RPC | Quién | Notas |
|---|---|---|
| `admin_list_users()` | admin | Directorio: perfil + correo y estado de invitación (de `auth.users`) + ubicaciones |
| `admin_update_user_access(user, rol, activo, ubicaciones[])` | admin | Rol + estado + ubicaciones en UNA transacción |
| `admin_provision_invited_user(user, nombre, rol, ubicaciones[])` | admin | Completa una cuenta recién invitada (activa) en una transacción |
| `admin_update_profile(user, nombre, rol, activo)` | admin | Heredada; mismas protecciones |
| `admin_set_user_locations(user, ubicaciones[])` | admin | Heredada; mismas protecciones |

Protecciones comunes de las RPC de usuarios (`private.assert_manageable_user`): exige admin activo; nadie se
modifica a sí mismo; **ningún administrador puede modificarse ni degradarse** desde estas funciones; el rol `admin`
**no se asigna** por RPC; las ubicaciones deben existir; un usuario activo necesita al menos una ubicación.
| `admin_list_variant_costs()` | admin | Costos (Fase 3 los calculará) |
| `admin_set_variant_cost(variante, centavos)` | admin | Resguardo; sin cálculo de costo promedio todavía |
| `catalog_set_primary_image(imagen)` | admin, operation | SECURITY INVOKER (RLS aplica). Cambia la principal en una transacción |
| `catalog_reorder_product_images(producto, imágenes[])` | admin, operation | SECURITY INVOKER. Reordena en una transacción |
| `admin_set_primary_image` / `admin_reorder_product_images` | admin | Heredadas (compatibilidad con el código desplegado antes de 2026-10-04); retirar tras desplegar |

## Reglas de integridad en base de datos

- SKU `UNIQUE` y con formato `^[A-Z0-9]+(-[A-Z0-9]+)*$`.
- Precio `bigint` en centavos MXN, `null` o `> 0` (nunca `$0`).
- `published` exige `status = 'active'` (CHECK) y, por trigger: variante activa con precio + imagen principal.
- Un producto publicado no puede perder su último precio/variante activa ni su imagen principal (trigger diferido).
- Una sola imagen principal por producto (índice único parcial).
- Perfil nuevo siempre `seller` inactivo; los metadatos del usuario nunca deciden el rol.

## Superficie pública (web sin sesión)

- La tienda usa `createPublicClient()` (sin cookies) → siempre consulta como `anon`, aunque haya sesión.
- `anon` puede leer exclusivamente: productos publicados y activos, sus variantes activas e imágenes,
  categorías activas, colecciones publicadas. Además, la consulta filtra explícitamente `published`/`status`.
- No expone: perfiles, ubicaciones, asignaciones, costos, borradores, archivados, proveedores, compras, inventario.

## Panel: sesión y autorización

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Proxy | `src/proxy.ts` → `src/lib/supabase/proxy.ts` | Solo `/panel/*`: refresca cookies de sesión (`getClaims`) y redirige a `/panel/login` sin sesión. Optimista; no consulta tablas |
| Servidor | `src/lib/auth/session.ts` | `requireStaff()` en el layout y en **cada página** (los layouts no se re-ejecutan al navegar): valida JWT, carga perfil, exige `active` |
| Server Actions | `src/lib/auth/actions.ts` y futuras acciones | Verifican sesión/rol dentro de la acción (`assertAdmin`); el proxy no cubre acciones |
| Base | RLS + grants | Decisión final sobre cada fila y operación |

- Sin registro público: `enable_signup = false` (local, `supabase/config.toml`). En la nube se configura en el
  Dashboard (ver “Configuración externa”).
- El login devuelve un mensaje genérico ante credenciales inválidas.
- La sesión vive en cookies (`@supabase/ssr`); no se usa localStorage para autenticación.

## Catálogo gestionado por `operation` (2026-10-04)

La cuenta de operación da de alta el catálogo real desde el local sin compartir la cuenta admin.

- Base: migración `20261004120000_operation_catalog.sql` (`private.can_manage_catalog()`; políticas de
  `products`, `product_variants`, `product_images` y `storage.objects` del bucket `product-images`; RPC `catalog_*`).
- Servidor: `requireCatalogManager()` en `/panel/productos/nuevo` y `/panel/productos/[id]`; Server Actions de
  catálogo con `assertCatalogManager()`; borrar productos/variantes sigue con `assertAdmin()`.
- UI: “Nuevo producto”, editor, variantes, fotos, estado y publicación; sin botones de borrar (para retirar una
  variante se marca inactiva) y sin costos.
- Sigue SOLO admin: costos (`private.variant_costs` y sus RPC), usuarios, invitaciones, roles, ubicaciones,
  categorías y colecciones, borrar productos/variantes, bucket `private-files`, matriz de permisos.

## Inventario (Fase 3A, 2026-10-04)

Migraciones `20261004130000_inventory_ledger.sql` y `20261004140000_inventory_idempotency_race.sql`.
Diseño: `docs/INVENTORY-3A-DESIGN.md`.

| | anon | seller | operation | admin |
|---|---|---|---|---|
| Leer `inventory_balances` / `inventory_operations` / `inventory_movements` | no (sin grant) | **no** (sin permisos nuevos en 3A) | sus ubicaciones (hoy Poza Rica) | todas |
| `inventory_open` (conteo inicial, una vez por variante + ubicación) | no | no | sus ubicaciones; variante activa; producto `draft`/`active` | sí |
| `inventory_adjust`, `inventory_reclassify` | no | no | **no** | sí |
| `inventory_history` | no | no | sus ubicaciones | sí |
| `admin_inventory_reconciliation` (solo lectura, no corrige) | no | no | no | sí |

- El navegador no escribe ninguna tabla de inventario: `authenticated` solo tiene `SELECT`. Además, triggers
  rechazan `INSERT`/`DELETE` de `anon`/`authenticated` y **cualquier** `UPDATE` de documentos y movimientos.
- Las RPC son `SECURITY DEFINER` con `search_path = ''`; el actor es `auth.uid()`, nunca un dato del
  formulario. Validan rol activo, ubicación asignada y activa, variante, cantidades (0–100 000), motivo y
  coherencia de signo, e idempotencia (misma clave + mismos datos → resultado original; datos distintos →
  `22023`).
- `CHECK ≥ 0` en todos los buckets: un negativo es imposible aunque falle una validación.
- Las variantes/productos con historial de inventario no se pueden borrar (FK `RESTRICT`); se desactivan o
  archivan. Tampoco se puede borrar un perfil con documentos de inventario (los usuarios se desactivan).
- Server Actions (`src/lib/inventory/actions.ts`): apertura con `assertCatalogManager()`; ajuste y
  reclasificación con `assertAdmin()`; después la RPC vuelve a validar todo.
- Pruebas: `tests/rls/inventory.test.mjs` (38) y `tests/e2e/inventory-panel.test.mjs` (12).

## Compras y recepciones (Fase 3B, 2026-10-05)

Diseño: `docs/PURCHASING-3B-DESIGN.md`. Migraciones `20261005120000` y `20261005120100`.

| | anon | seller | operation | admin |
|---|---|---|---|---|
| `suppliers` | — | — | — | SELECT, INSERT, UPDATE (sin DELETE) |
| Órdenes, líneas, recepciones, correcciones (tablas) | — | — | — (solo RPC sanitizadas) | SELECT; escritura solo por RPC |
| `private.purchase_order_item_costs` | — | — | — | — (solo RPC de admin) |
| `receiving_orders`, `receiving_order_lines`, `purchase_receive`, `receipt_history` | — | — | sus ubicaciones (hoy Poza Rica) | todas |
| `admin_purchase_*`, `purchase_receipt_correct` | — | — | — | sí |

- 26 funciones nuevas: **16 RPC** (`public`, `SECURITY DEFINER`, `search_path = ''`, `EXECUTE` solo
  `authenticated`) y **10 internas** (`private`, sin `EXECUTE` para `anon`/`authenticated`).
- **Costos privados por esquema**: las tablas públicas de compras no contienen importes; el costo vive en
  `private` y solo lo devuelven `admin_purchase_orders` / `admin_purchase_order_detail`, que calculan subtotales
  y totales en la base.
- **Operation** recibe solo datos operativos: folio, estado, proveedor (nombre/tipo), referencia externa,
  producto, foto, SKU, cantidades pedidas/recibidas/pendientes y si la variante está contada. Nunca costo,
  subtotal, total, moneda ni notas internas. Declara disponible/dañado solo en el acto de recepción; después
  aplican las reglas de 3A (ajustes y reclasificación solo admin).
- Triggers rechazan escrituras de `anon`/`authenticated` en compras y cualquier `UPDATE` de recepciones y
  correcciones. Ninguna orden se borra (se cancela con motivo); proveedores se desactivan.
- Recepción bloqueada si la variante está “Sin contar” en la ubicación destino.
- Seller sin permisos nuevos; inactivo y anónimo sin acceso.
- Pruebas: `tests/rls/purchasing.test.mjs` (55), `tests/e2e/purchasing-panel.test.mjs` (14).

## Qué recibe cada rol en el panel

- La matriz rol → permisos (`src/lib/permissions.ts`) es **server-only**: no está en el JavaScript del navegador.
  El servidor envía a cada usuario solo los permisos de su propio rol (`permissionsFor`). Vocabulario seguro para
  el cliente (nombres de permisos y etiquetas de rol): `src/lib/roles.ts`.
- `/panel/configuracion` decide en servidor con el rol verificado de la sesión:
  - **admin**: “Mi cuenta” + usuarios, asignaciones, ubicaciones y matriz.
  - **operation / seller**: solo “Mi cuenta” (nombre, correo, rol, estado, ubicaciones asignadas, cambiar
    contraseña, cerrar sesión). No se consulta el directorio de usuarios ni se renderiza la matriz.
- La carga de datos del panel (`operations-live.ts`) solo consulta `profiles`/`user_locations` completos para admin;
  los demás usan su propia cuenta, ya presente en la sesión. RLS sigue limitando a cada usuario a su propio perfil.
- Verificado con `npm run test:panel` (HTML y carga RSC entregados a cada rol).

## Gestión de usuarios (admin)

`/panel/configuracion` (solo admin, decidido en servidor) → “Usuarios”:

- Lista en tarjetas (usable a 360 px): nombre, correo, rol, estado (Activo / Inactivo / Invitación pendiente),
  ubicaciones y avisos de estado incompleto (“Activo sin ubicaciones”, “Invitación incompleta”).
- **Invitar usuario**: nombre, correo, rol **Operación o Vendedor** (Administrador no se ofrece), una o varias
  ubicaciones.
- **Gestionar acceso** (usuarios no admin): rol Operación/Vendedor, ubicaciones (Poza Rica, Puebla, Xalapa, varias),
  Activo/Inactivo. Desactivar, cambiar rol o quitar ubicaciones pide **confirmación** en un diálogo MÓR.
- Administradores aparecen como “cambios solo por procedimiento protegido”.
- Server Actions en `src/lib/users/admin-actions.ts`; cada una ejecuta `assertAdmin()` y luego la RPC con la
  sesión del admin (la base vuelve a verificar). Las Server Actions son endpoints públicos (su id está en el JS):
  probado que llamarlas directamente como operación, vendedor o inactivo devuelve “No tienes permiso”.

### Desactivar acceso

`active = false` (nunca se borran usuarios ni historial). Efecto inmediato aunque la sesión siga abierta:
`private.is_staff()` deja de ser verdadero → RLS no devuelve datos internos; `requireStaff()` en servidor
redirige al acceso. La cuenta Auth sigue existiendo (probado).

### Contraseñas

Solo Supabase Auth las guarda. El usuario define/cambia **su propia** contraseña (`supabase.auth.updateUser` con su
sesión) en `/panel/cuenta/contrasena` (“Mi cuenta → Cambiar contraseña”). Nunca pasan por nuestras tablas; ningún
administrador puede verlas.

## Recuperación de contraseña (“Olvidé mi contraseña”)

1. `/panel/login` → “¿Olvidaste tu contraseña?” → `/panel/forgot-password` (solo pide el correo).
2. Server Action `requestPasswordReset`: `supabase.auth.resetPasswordForEmail(correo, { redirectTo })` con el cliente de
   servidor `@supabase/ssr` (flujo **PKCE**: el verificador queda en una cookie del navegador que pidió el enlace).
   `redirectTo = NEXT_PUBLIC_SITE_URL + /panel/auth/recovery` (sin `NEXT_PUBLIC_SITE_URL`, el origen de la petición).
   **Respuesta siempre neutra** exista o no la cuenta (“Si existe una cuenta asociada…”); los errores de Supabase solo
   se registran en servidor, sin el correo. No se usa la Admin API.
3. El correo (plantilla estándar `{{ .ConfirmationURL }}`) pasa por Supabase y vuelve a `/panel/auth/recovery?code=…`,
   que canjea el código por una sesión (`exchangeCodeForSession`) y redirige a `/panel/reset-password` (sin tokens en
   la URL final). También acepta `?token_hash=…&type=recovery` si algún día se personaliza la plantilla.
4. `/panel/reset-password` exige en servidor una **sesión de recuperación**: método de autenticación más reciente del
   JWT (`amr`, validado con `getClaims`) = `otp`/`recovery` y de hace ≤ 30 min. Un login normal (`amr = password`) no
   puede usarla; para eso está “Mi cuenta → Cambiar contraseña”.
5. Server Action `resetPassword`: mínimo 10 caracteres y confirmación igual → `supabase.auth.updateUser({ password })`
   → `signOut({ scope: "global" })` (cierra la sesión de recuperación y cualquier otra sesión de la cuenta) → acceso
   con “Tu contraseña se actualizó”. No queda una pantalla desde la que reenviar la operación.

Limitaciones: el enlace debe abrirse en el **mismo navegador** que lo pidió (PKCE); en otro dispositivo aparece
“enlace no válido” y basta con pedir otro. Supabase limita la frecuencia de correos de recuperación por cuenta y por
hora; la app no revela si se alcanzó el límite (mensaje neutro). Las contraseñas nunca pasan por nuestras tablas ni
por logs; ningún administrador puede verlas.

## Invitaciones

Flujo (`inviteUser`, servidor):

1. `assertAdmin()`; validación: nombre (1–120), correo, rol ∈ {operation, seller}, ≥1 ubicación existente.
2. Duplicados: si el correo ya existe en `auth.users` (vía `admin_list_users`) se rechaza.
3. Admin API (clave secreta, solo servidor): `auth.admin.inviteUserByEmail(correo, { data: { display_name },
   redirectTo: SITE_URL/panel/auth/callback })`. Crea la cuenta y Supabase envía el correo. El trigger crea el
   perfil como `seller` **inactivo** (sin acceso).
4. RPC `admin_provision_invited_user` (una transacción): nombre, rol, activo y ubicaciones.

**Consistencia Auth ↔ perfil (no hay transacción entre Auth y la base):** si el paso 4 falla, se **compensa**
borrando la cuenta recién creada (`auth.admin.deleteUser`; el perfil cae en cascada) y el enlace del correo deja de
funcionar. Si la compensación también falla, la cuenta queda inactiva y sin ubicaciones (sin acceso) y el panel la
marca “Invitación incompleta” para repararla con “Gestionar acceso”. Si el paso 3 falla, no se crea nada.

Aceptación (plantilla estándar `{{ .ConfirmationURL }}`, sin cambios en el Dashboard):

1. El correo enlaza a Supabase (`/auth/v1/verify`), que valida el token y redirige a
   `http://localhost:3000/panel/auth/callback#access_token=…&type=invite` (permitido por la Redirect URL
   `http://localhost:3000/**`).
2. `/panel/auth/callback` (cliente) toma la sesión del fragmento `#`, la guarda en cookies, limpia la URL y lleva a
   `/panel/cuenta/contrasena`. Los tokens no se muestran ni registran.
3. La persona define su contraseña → entra a `/panel` con su rol y ubicaciones.

Alternativa por servidor (si algún día se personaliza la plantilla): `/panel/auth/confirm?token_hash=…&type=invite`
o `?code=…` (PKCE) también están soportados.

**“Supabase aceptó la invitación” ≠ “el correo llegó”.** La app solo puede confirmar lo primero.
El correo integrado de Supabase (sin SMTP propio) **solo entrega a direcciones del equipo** del proyecto y tiene un
límite bajo de envíos por hora; para invitar a cualquier correo hay que configurar SMTP propio (Dashboard → Auth →
SMTP). La app muestra un mensaje específico si Supabase rechaza por dirección no autorizada o por límite.

## Administradores (procedimiento protegido)

El panel **no** crea ni promueve administradores. Para el admin real (Kunio) o un segundo admin, el propietario,
desde el Dashboard del proyecto correspondiente:

1. Authentication → Users → **Invite user** con el correo real (o la persona acepta una invitación normal como
   Vendedor primero).
2. SQL Editor (ejecuta como propietario; no pasa por la app):
   ```sql
   update public.profiles
      set role = 'admin', active = true, display_name = '<nombre>'
    where id = (select id from auth.users where email = '<correo-real>');
   ```
3. Verificar en `/panel/configuracion` que aparece como Administrador.

Degradar o desactivar a un admin también es SQL del propietario, y solo si queda al menos otro admin activo:
```sql
select count(*) from public.profiles where role = 'admin' and active; -- debe ser > 1 antes de degradar
```
Nunca guardar correos o contraseñas reales en seeds, pruebas, SQL versionado ni documentación.

## Storage

| Bucket | Público | Lectura | Escritura |
|---|---|---|---|
| `product-images` | sí (URL pública) | cualquiera con la URL | admin y operation (INSERT/UPDATE/DELETE en `storage.objects`, `can_manage_catalog()`) |
| `private-files` | no | solo admin (URL firmada) | solo admin |

- Las rutas de imagen usan UUID; sin política de SELECT para `anon`, no se pueden listar.
- Limitación conocida: en un bucket público, la imagen de un borrador es accesible si alguien conoce su URL exacta.
  Si eso no es aceptable, mover borradores a `private-files` y copiarlos al publicar (decisión pendiente).
- Los logos MÓR permanecen en `public/brand/logos/` (activos versionados).

## Configuración externa (NO versionable; hacerla en el Dashboard del proyecto de desarrollo)

| Ajuste | Valor |
|---|---|
| Auth → Sign In / Providers → Allow new users to sign up | **Desactivado** (verificado por prueba: `signup_disabled`) |
| Auth → Email → Confirm email | Activado |
| Auth → URL Configuration → Site URL | `http://localhost:3000` (dev) |
| Auth → URL Configuration → Redirect URLs | `http://localhost:3000/**` (remoto actual; cubre `/panel/auth/callback`) |
| Auth → Password → longitud mínima | 10 (verificado en remoto con `supabase config diff`) |
| Auth → SMTP | Propio, para invitar a cualquier correo (sin él, solo direcciones del equipo y pocos envíos/hora) |
| Auth → Email Templates → Invite user | Estándar `{{ .ConfirmationURL }}` funciona tal cual (no requiere cambios) |
| API → Exposed schemas | `public`, `graphql_public` (no añadir `private`) |

## Pruebas (`tests/rls/*.test.mjs`)

> Estado actual (Fase 3B): `npm run test:rls` 178/178 y `npm run test:panel` 63/63. Todas las suites usan
> la salvaguarda de datos reales (`tests/helpers/real-data-guard.mjs`) y limpian solo IDs exactos propios;
> reglas en `docs/INVENTORY-3A-DESIGN.md §11`. La sección siguiente describe la primera versión (42/42).

Consultas directas a la Data API con la publishable key, como haría cualquier navegador. Usuarios de prueba
(`*@mor-commerce.test`, sin datos personales) creados con `npm run test:users`. Los fixtures se crean y borran
en cada corrida (verificado: 0 productos y bucket vacío al terminar).

- **Registro público**: `signUp` → `422 signup_disabled`.

- **anon**: ve publicados; no ve borradores/activos sin publicar, perfiles, ubicaciones, asignaciones, costos; no escribe.
- **seller Puebla**: ve productos activos; no costos (RPC 42501, esquema `private` rechazado); solo su perfil;
  solo Puebla (Xalapa → 0 filas); RPC admin → 42501.
- **operation Poza Rica**: catálogo activo y solo PZR; sin costos; sin administración de roles; no edita catálogo.
- **Escalamiento** (seller y operation): no cambian `role`/`active`, no se asignan ubicaciones, no insertan
  perfiles/productos/ubicaciones, no suben a Storage.
- **inactivo**: sin datos internos aunque la cuenta Auth exista.
- **admin**: ve perfiles/asignaciones/ubicaciones, consulta costos por RPC, administra perfiles, no puede degradarse.
- **Reglas**: no publicar sin imagen, no publicar borrador, SKU único, precio 0 rechazado, imagen principal protegida.
- **CRUD (`catalog-crud.test.mjs`)**: borrador → variante (centavos) → 2 fotos en Storage → activar → publicar →
  cambio de principal y reorden por RPC con el producto publicado → anon ve producto y fotos (URL pública 200) →
  no se puede quitar el último precio de un publicado → despublicar lo retira; vendedor: RPC del editor 42501 y no
  puede borrar fotos en Storage.

Pruebas de lo que llega al navegador (`tests/e2e/panel-access.test.mjs`, `npm run test:panel`, requiere el servidor
en marcha) — ejecutadas: 10/10 ✔. Inicia sesión con las mismas cookies de `@supabase/ssr` y revisa el HTML/RSC:
admin recibe usuarios, ubicaciones y matriz; operation y seller solo “Mi cuenta” y nunca la matriz, claves de
permisos ajenos (`users.manage`, `costs.view`, `sales.view_all`, `returns.authorize`), otros usuarios ni ubicaciones
no asignadas; seller no entra al editor de productos; sin sesión e inactivo → acceso.

Gestión de usuarios (`tests/rls/user-admin.test.mjs`): directorio con correos; cuenta invitada nace sin acceso;
invitar seller (Puebla) y operation (varias ubicaciones); invitar como admin → 42501; cambiar rol/ubicaciones,
quitar ubicación, desactivar (la misma sesión pierde acceso; la cuenta Auth sigue), reactivar; activo sin ubicación
y ubicación inexistente → 22023; promover a admin (RPC nueva y heredada) → 42501; modificar admins o a sí mismo →
42501; operation/seller/inactivo: todas las RPC de usuarios → 42501 y la Admin API de Auth rechaza su sesión y la
publishable key; ninguna cuenta creada por los ataques. Cuentas invitadas de prueba creadas con
`generateLink({ type: "invite" })` (sin enviar correo) y borradas al terminar.

Server Actions directas (`tests/e2e/panel-access.test.mjs`): se localiza el id público de `inviteUser` /
`updateUserAccess` en el JS y se invoca con el formato de React; control positivo como admin (llega a la
validación); operation, seller e inactivo → “No tienes permiso”; rol `admin` → “Rol inválido”.

Bundle del navegador (`.next/static`, 42 archivos): no contiene el valor de la clave secreta, ni
`SUPABASE_SECRET_KEY`, ni `createAdminClient`, ni nombres de RPC de usuarios.

Recuperación de contraseña (`tests/e2e/password-recovery.test.mjs`, dentro de `npm run test:panel`): cuenta temporal
`.test` creada y borrada en cada corrida; enlace real generado con `generateLink` (sin enviar correo) y abierto contra
`/panel/auth/recovery`. Verifica: enlace en el login; correo existente e inexistente → respuesta idéntica; formato
inválido; sin sesión y con sesión normal (`password`) → rechazado; enlace inválido → aviso; contraseña < 10 y
confirmación distinta → rechazadas; cambio válido → redirige al acceso; la anterior deja de funcionar y la nueva sí;
la sesión de recuperación usada no permite otro cambio; sin tokens en la página; `profiles` sin contraseñas.

Verificaciones manuales del propietario en el navegador (2026-10-03):

- Login real y editor de catálogo.
- **Invitación real de extremo a extremo**: invitación enviada desde el panel como `operation` → correo recibido →
  enlace aceptado → contraseña establecida → acceso al panel con la experiencia de operación.

## Cuentas del proyecto de desarrollo

| Cuenta | Uso |
|---|---|
| `admin@`, `operacion.pzr@`, `vendedor.pue@`, `inactivo@mor-commerce.test` | **Solo desarrollo/pruebas** (`npm run test:users`, `test:rls`, `test:panel`). No son usuarios operativos de MÓR; dominio `.test` reservado, sin datos personales |
| Cuenta real del propietario | Administrador real del proyecto de desarrollo. Llegó por invitación normal (como `operation`) y fue promovida a `admin` con el procedimiento protegido (SQL del propietario sobre el proyecto enlazado, 2026-10-03). Su correo no figura en el repositorio |

La promoción se ejecutó con `supabase db query --linked -f <archivo local fuera del repo>`: un bloque que identifica
por condición la única cuenta confirmada y activa fuera del dominio de prueba, aborta si no hay exactamente una,
actualiza `profiles.role = 'admin'` y comprueba que queden al menos dos administradores activos. Sin correos,
contraseñas ni tokens en el SQL. Verificación posterior (solo lectura, con la identidad de la cuenta bajo el rol
`authenticated`): `is_admin()` verdadero, acceso a las 3 ubicaciones, directorio de usuarios, catálogo completo y
RPC de costos. Un administrador no necesita filas en `user_locations` para ver todas las ubicaciones.
