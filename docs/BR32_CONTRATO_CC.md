# BR-32 · Contrato para CC

Base: backend/br-31 @ 0c17788. Solo desarrollo local; esta entrega no aplica migraciones a staging.

## Tomas y puntaje

`listing_photo_shot` admite exactamente: `frente`, `frente34`, `trasera`, `trasera34`, `lateral_izq`, `lateral_der`, `asientos_del`, `asientos_tras`, `tablero`, `motor`, `cajuela`, `rines`, `llantas`, `abajo`, `detalle`, `defecto`, `otra`.
La migración renombra los valores existentes: frente → frente34, perfil → lateral_izq, interior → asientos_del. Trasera y el resto conservan su significado. El nuevo frente es una toma frontal, distinta de frente34. CC debe dejar de enviar perfil/interior y actualizar sus etiquetas y selectores.

Puntaje de fotos: 8 puntos si existen frente34, trasera34, asientos_del, tablero, motor y al menos uno de los dos laterales. Otros 2 puntos requieren esas seis clave y al menos cuatro categorías recomendadas distintas: frente, trasera, el segundo lateral, asientos_tras, cajuela, rines, llantas, abajo. Dos fotos con la misma etiqueta cuentan una sola vez. Si solo existe un lateral, satisface la clave y no cuenta como recomendado. Solo cuentan medios finalizados, con objeto de Storage existente y sin eliminación pendiente. Los componentes `photos=8` y `extraShots=2` quedan fijos; las otras ponderaciones conservan su contrato. El mínimo de seis imágenes para enviar a revisión sigue vigente.

`listing_ownership_details.originality_status` agrega `restomod`; el campo sigue siendo text con CHECK (no era un enum PostgreSQL).

## Fotos de problemas y modificaciones

Se reutiliza la galería y su circuito de seguridad: reservar/subir con las acciones existentes, `finalizePhotoUploadAction(reservationId, shot)`, y asociar el ID del medio finalizado. No se insertan paths ni archivos mediante el payload rich. Se mantienen los límites y el tratamiento de variantes de la galería; estas fotos cuentan dentro del máximo de la galería. Una foto puede ilustrar varios detalles.

RPC autenticada del propietario, solo draft/changes_requested:

```ts
await supabase.rpc('set_listing_detail_photos', {
  target_listing_id: listingId,
  target_kind: 'flaw', // o 'modification'
  target_item_id: flawId,
  target_media_ids: [photoB, photoA], // 0–4 UUID distintos, del mismo anuncio
});
```

La lista completa reemplaza las asociaciones y define su orden. Enviar `[]` quita todas las asociaciones sin borrar archivos de galería. Para borrar el archivo, usar el circuito existente de borrado de fotos; la eliminación final del medio elimina sus asociaciones por FK. Medios inexistentes, de otro anuncio, en eliminación, listas duplicadas y más de cuatro IDs se rechazan atómicamente. No hay DML directo para clientes sobre `listing_detail_photos`.

`save_listing_rich` acepta `id` estable y `photo_ids` en cada elemento de `listing_flaws` y `listing_modifications`. CC puede generar el UUID antes del primer guardado o releer la tabla tras guardar. Mantener el mismo ID al editar conserva sus asociaciones. Omitir `photo_ids` conserva; `[]` limpia; null no es válido. Omitir el detalle de la lista completa lo elimina junto con sus asociaciones. No enviar IDs de otro anuncio. El campo antiguo `listing_flaws.photo_id` se migra como primera asociación; para clientes antiguos que lo envíen, reemplaza la lista por cero o una foto. Para evitar perder asociaciones múltiples, CC debe usar `photo_ids` y omitir el campo antiguo al guardar.

`get_public_listing_rich(listingId)` devuelve `flaws[].photo_ids` y `modifications[].photo_ids` ordenados. Son IDs de la galería: resolver sus URLs/variantes por el contrato de medios existente. Esta proyección es pública solo para anuncios publicados y filtra medios eliminados o sin objeto. Para edición, leer `listing_detail_photos` filtrado por listing_id y ordenado por sort_order; contiene flaw_id o modification_id y media_id. RLS permite dueño/staff en privado y lectura pública de anuncios publicados. La vista previa del dueño incluye esas listas.

## Historia por temas

Ya existían `listings.ownership_history` (cómo llegó, 5000 caracteres) y `listings.sale_reason` (motivo de venta, 2000). Se agrega `listings.usage_history` (uso, 5000). Son independientes de owner_description.
`save_listing_rich` recibe los tres en el nivel superior del payload, junto con las secciones rich obligatorias. Omitir conserva; null o string vacío limpia; se recortan espacios exteriores. Se guardan en la misma transacción que las secciones y cobertura. `saveRichListingAction` reenvía los tres campos FormData si están presentes. La proyección pública rich y la del dueño incluyen las mismas claves.

## Superadmin y revisión

`app_role` agrega `superadmin`, restringido en base de datos al UUID `5d97d998-572b-4f8f-b057-7257278e32ee` y username `rodrigo`. La migración promueve únicamente esa cuenta existente si coincide; no crea usuarios. Los clientes no pueden asignar superadmin a otros UUID, ni siquiera Rodrigo. Admin/staff no pueden otorgar ni retirar ese rol. Se mantiene el control del último administrador, contando admin y superadmin.

`is_superadmin()` comprueba rol y UUID; `is_admin()` incluye admin/superadmin; `is_staff()` incluye staff/admin/superadmin. Los guardas de autenticación de aplicación aceptan superadmin donde se requiere admin/staff. CC debe incluirlo en etiquetas de rol y evitar comparar solamente `role === 'admin'`; no mostrarlo como opción asignable a otros usuarios. Las API administrativas conservan las comprobaciones de operador editorial cuando corresponden.

La autoaprobación usa el flujo vigente: `claim_listing_for_review(id)` y luego `decide_listing_review(id,'approved')`, que aprueba y publica atómicamente. Admin y staff siguen recibiendo own_listing para sus anuncios. No se restablece la RPC antigua publish_legacy_approved_listing. No se permite el atajo de cambiar estado por escritura directa. Los anuncios propios deben llegar a submitted mediante el envío normal, con sus controles de readiness.

Al publicarse el anuncio propio de superadmin, `listing_status_history.review_note` contiene exactamente `autoaprobado por superadmin`; actor_id conserva el UUID real. Mostrar ese texto en el historial. Las revisiones independientes dejan review_note en null. El resto del flujo de revisión conserva sus conflictos, bloqueos y auditoría.

## Migraciones

1. `202612090001_br32_enums.sql`: renombrado/ampliación de tomas y nuevo rol; debe confirmar antes de usar valores nuevos.
2. `202612090002_br32_assistant_details.sql`: puntaje, restomod, uso, asociaciones, guardado y proyección.
3. `202612090003_br32_superadmin.sql`: identidad del rol, permisos, autoaprobación e historial.

CC conserva `frente34`, `lateral_izq`, `lateral_der`, `asientos_del`, `asientos_tras`, `usage_history` y `restomod` tal como los usa hoy.

```ts
await supabase.rpc('claim_listing_for_review', { target_listing_id: listingId });
await supabase.rpc('decide_listing_review', {
  target_listing_id: listingId,
  target_decision: 'approved',
});
```

Ambas RPC devuelven una fila con `success: boolean` y `conflict_code: string | null`. La decisión también acepta `target_message: string | null` opcional.
