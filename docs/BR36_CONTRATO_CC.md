# BR-36 · Invitaciones y carrusel

Aplicar en orden `202612120001_br36_founder_invites.sql`, `202612120002_br36_home_hero.sql` y `202612120003_br36_staff_car_label.sql`. Todas las funciones están en `public` y devuelven JSONB. En Supabase JS, leer primero el error de transporte. Las operaciones privadas devuelven `{ok:true,data:…}` o `{ok:false,code:…}`, salvo revocar, que devuelve `{ok:true}`.

Después aplica `202612120004_br36_get_invite_example_listing.sql` para leer el ejemplo guardado.

## Retorno de Auth

En Supabase → Authentication → URL Configuration → Redirect URLs, agrega al proyecto de cada entorno solo su patrón. Sustituye el marcador por el host exacto de la aplicación en `NEXT_PUBLIC_SITE_URL`.

- Staging → `https://<host-staging>/auth/callback**`
- Producción → `https://<host-produccion>/auth/callback**`

Mantén las entradas de confirmación y recuperación. El sufijo permite parámetros como `?next=/invitacion/<codigo>` y también otros sufijos del callback. Evita comodines en el dominio. [Supabase recomienda rutas exactas en producción](https://supabase.com/docs/guides/auth/redirect-urls) cuando los destinos son fijos.

En local, `supabase/config.toml` admite `/auth/callback**` con HTTP en localhost y 127.0.0.1, puertos 3000 y 3217. La configuración se carga al iniciar la pila.

## Emisión

| Tipo | Serie | Quién emite, reenvía o revoca | Canje |
|---|---|---|---|
| seller_founder | VF | admin, superadmin | Acceso de vendedor con placa |
| staff_founder | EF | superadmin | Rol staff con placa, sin alta de vendedor |
| seller | sin serie | admin, superadmin | Acceso de vendedor |

`next_invite_number(target_type text)` permite a staff consultar antes de emitir. Devuelve por ejemplo `{"ok":true,"data":{"type":"seller_founder","founderSeries":"VF","founderNumber":8,"folio":"VF-08"}}`. Es orientativo. Mostrar siempre el folio devuelto al emitir.

`issue_invite(target_type text, car_label text = null, invitee_name text = null, messenger_url text = null, phone text = null, internal_note text = null, expires_at timestamptz = null)` emite una invitación. El vencimiento predeterminado es de 14 días. Solo los vendedores admiten etiqueta pública de hasta 40 caracteres. Nombre, contacto y nota son privados.

```ts
const { data: result, error } = await supabase.rpc("issue_invite", {
  target_type: "seller_founder", car_label: "Porsche 924",
  invitee_name: "Andrea", internal_note: "Contacto por evento"
})
if (!error && result.ok) {
  const { id, code, link, type, founderSeries, founderNumber, folio, expiresAt } = result.data
  // link = /invitacion/<code>  ·  code = 48 hex
}
```

`seller` devuelve null en serie, número y folio. La RPC anterior `issue_seller_invites()` queda limitada a admin y superadmin para lotes de vendedores sin número.

El menor número libre se reserva al emitir. Se reutiliza al vencer o revocar sin canje. El canje mantiene el número aunque la invitación caduque después. Cada cuenta admite una placa. Las aprobaciones tempranas de postulaciones conservan su comportamiento y comparten el cupo VF. Se respetan números existentes. Si se agota el cupo, las aprobaciones continúan sin placa y emitir una invitación de fundador devuelve `FOUNDER_LIMIT_REACHED`. Configuración privada para el operador de base de datos, con EF inicial en 50 por falta de un tope especificado.

```sql
update seller_access_private.settings
set founder_limit = 10, staff_founder_limit = 50 where singleton;
```

## Apertura, ejemplo y canje

`get_invite_preview(code text)` admite anon y authenticated. No cachear entre usuarios. Registra la primera apertura. Un código revocado, desconocido o mal formado devuelve solo `{"status":"invalid"}`. Los demás estados son `valid`, `expired`, `used`.

```json
{"status":"valid","type":"seller_founder","carLabel":"Porsche 924","founderSeries":"VF","founderNumber":8,"expiresAt":"2027-01-14T18:00:00Z","redeemedByMe":false,"exampleListing":null}
```

`set_invite_example_listing(target_id uuid)` permite a staff fijar el ejemplo o quitarlo con null. Guarda `invite_example_listing_id`. Rechaza con `INVALID_LISTING` si falta, está en eliminación, no está publicado o contiene la palabra Tst en marca, modelo libre o título. Se revalida al abrir. La tarjeta tiene el formato del hero sin labelType, con cover null si falta foto.

`redeem_seller_invite(target_code text)` requiere sesión y correo confirmado. Reutiliza la respuesta de `get_my_seller_access()`. Un segundo canje de la misma cuenta devuelve éxito sin repetir la asignación. Para EF actualizar la sesión de la interfaz y consultar el rol del perfil. No se degrada una cuenta admin o superadmin. Errores relevantes incluyen `EMAIL_UNCONFIRMED`, `INVALID_INVITE`, `EXPIRED_INVITE`, `ALREADY_FOUNDER`, `ALREADY_APPROVED`, `PENDING`, `FORBIDDEN` y `RATE_LIMITED`.

`get_founder_badge(target_username text)` es pública. Devuelve null o, por ejemplo, `{"type":"staff_founder","founderSeries":"EF","founderNumber":2,"label":"Equipo fundador No. 02"}`. Perfil y ficha muestran label. El booleano anterior sigue disponible para VF.

## Programa de vendedores

Al abrir el panel llama a `get_invite_example_listing()` sin argumentos. Staff, admin y superadmin reciben `{ok:true,data:tarjeta}` con el mismo formato que `exampleListing`. Usa `data.id` para preseleccionar el anuncio. Si se quitó, dejó de ser público o ahora es de prueba, devuelve `{"ok":true,"data":null}`. Una cuenta sin permisos recibe `FORBIDDEN`. Anon carece de permiso de ejecución.

```ts
const { data: result, error } = await supabase.rpc("get_invite_example_listing")
if (error || !result?.ok) throw new Error("No se pudo leer el anuncio de ejemplo")
const selectedId = result.data?.id ?? null
```

## Seguimiento

`list_invites(target_offset integer = 0)` devuelve a staff `data.items` (hasta 50) y `data.total`, más recientes primero. Cada fila incluye id, type, folio, inviteeName, carLabel, phone, messengerUrl, internalNote, issuedAt, openedAt, acceptedAt, expiresAt, revokedAt y status (enviada, abierta, aceptada, vencida, Pidió otra o revocada).

Desde `202612120006_br36_invite_renewal.sql`, llamar a `supabase.rpc("request_invite_renewal", { code })` desde la pantalla de enlace vencido (anon o authenticated). Devuelve `{ok:true,data:null}` incluso al repetir, o `INVALID_INVITE` si no corresponde. No cambia la vigencia ni reserva folio. En `list_invites`, mostrar `status: "Pidió otra"` con `renewalRequestedAt` y permitir reenviar o revocar. Ambas acciones limpian la solicitud al completarse.

`manage_invite(target_id uuid, target_action text, expires_at timestamptz = null)` admite `resend` y `revoke`. Reenviar devuelve la misma estructura que emitir, con código y folio originales y vigencia renovada para compartir manualmente. Si el número vencido ya se reasignó devuelve `NUMBER_UNAVAILABLE`. Una aceptada o revocada devuelve `CONFLICT`.

```ts
await supabase.rpc("manage_invite", { target_id: id, target_action: "resend" })
await supabase.rpc("manage_invite", { target_id: id, target_action: "revoke" })
```

## Postula tu auto

`apply_to_sell(target_brand text, target_model text, target_year integer, target_city text, target_description text, target_photo text, target_municipality_id text = null)` sirve con sesión y correo confirmado. Reutilizar `applyToSell(formData)` en `src/app/seller-access/actions.ts` para subir la foto privada. Desde `202612120005_br36_application_municipality.sql`, enviar `municipality_id` (clave INEGI de cinco cifras) en el formulario. La acción lo pasa como `target_municipality_id`. La RPC valida la clave, guarda la ciudad oficial y devuelve `municipalityId` en la cola. Sin clave conserva la ciudad anterior. Campos brand, model, year, city, description (20–600 caracteres) y photo (hasta 4 MiB). Con sellerAccess habilitado ya existe `/vender/solicitud`. En main falta la página `/vender` con el CTA. `/staff/solicitudes` llama a `list_seller_applications('pending',0)`. Solo admin y superadmin tienen permiso de lectura y decisión. El rol staff básico queda fuera de esta cola.

## Home

`get_home_editorial_selection()` conserva weekly, premium, featured y nextRefreshAt. Leer `hero` en orden, también disponible en `getHomeEditorialSelection()`. Hasta cinco tarjetas de publicados con foto. Primero weekly, luego los premium manuales en el orden de Editorial y después fill por puntaje descendente, publicación más reciente e id. El relleno puede quedar por debajo del mínimo editorial y no lleva insignia. El rotador de escritorio consume esta lista. El diseño móvil conserva la tarjeta semanal.

```json
{"id":"e3600000-0000-4000-8000-000000000009","folio":"DRVN-1001","title":"Porsche 924","priceMxn":325000,"city":"Puebla","cover":{"url":"/api/portada/e3600000-0000-4000-8000-000000000009","width":960,"height":640},"labelType":"featured"}
```

La URL relativa de portada valida que el anuncio siga publicado y redirige a una URL firmada temporal. Usar la ruta relativa como referencia estable.
