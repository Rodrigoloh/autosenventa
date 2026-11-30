# Fase 7 · Contrato backend de Comunidad / Spots

La UI puede importar los contratos de `@/lib/spots-types`, las consultas de servidor de `@/lib/spots` y la acción de `@/app/spots/actions`. Todas devuelven `{ok:true,data}` o `{ok:false,error}`. La identidad y el rol se obtienen de la sesión. Las páginas y los estilos quedan para diseño.

## Consultas

| Función | Entrada | Resultado |
| --- | --- | --- |
| `queryPublicSpots(query?)` | `slug`, `city`, `category`, `search`, `limit`, `offset` opcionales | `PublicSpot[]`. Sólo la versión aprobada vigente de spots visibles. Para detalle, pasar el slug y leer el primer elemento. El array vacío indica que no hay coincidencias. |
| `queryPrivateSpots(scope, options?)` | `scope: "owner" \| "staff"`, `id?`, `offset?`, `reviewQueue?` | `PrivateSpot[]`. Owner consulta sus spots. Staff consulta todos. Páginas de 24, más nuevos primero. |
| `querySpotModeration(spotId?, offset?)` | ID opcional y desplazamiento | `{reports,audit}` para staff. Sin ID, reportes pendientes globales y auditoría global. Con ID, todos los estados de reporte y la auditoría de ese spot. Cada lista pagina 24. |

Campos de `PublicSpot`: `id`, `slug`, `title`, `description`, `category`, `city`, `region`, `address`, `latitude`, `longitude`, `author_username`, `favorite_count`, `viewer_favorited`, `can_report`, `media`. Dirección, coordenadas y username pueden ser nulos. Los medios llevan `id`, `altText`, `sortOrder` y `signedUrl` (nula si falta el objeto o falla la firma). La firma caduca en 120 segundos. Una firma emitida antes de ocultar un spot puede seguir funcionando hasta su vencimiento. No persistir ni cachear URLs firmadas para reutilizarlas fuera de ese plazo.

La lista pública ordena por creación descendente e ID descendente. `city` busca coincidencia exacta sin distinguir mayúsculas, `search` busca por subcadena en título, descripción y ciudad. Límite predeterminado 24, máximo 50. El RPC de lectura `get_public_spots` devuelve los mismos campos salvo `signedUrl`. La consulta de servidor añade las firmas. El RPC de paths sólo está disponible para service role y verifica que el medio pertenece a la revisión publicada y visible.

`PrivateSpot` contiene `id`, `slug`, `hidden`, `created_at`, `published_revision_id` y `spot_revisions`. Cada revisión tiene `id`, `spot_id`, `status`, `reviewer_id`, `updated_at`, campos de contenido y `spot_media` con `id`, `storage_path`, `alt_text`, `sort_order`. Una fila pendiente puede coexistir con revisiones históricas. Para la bandeja staff, usar `reviewQueue: true` para filtrar spots y revisiones a `submitted` e `in_review` antes de paginar. Los IDs inválidos y el uso de esa opción en scope owner devuelven `SPOT_INVALID_INPUT`. Los paths privados pueden firmarse con el cliente Supabase de la sesión para vista previa.

Un reporte de staff contiene `id`, `spot_id`, `reason`, `details`, `status`, `created_at`. Un evento contiene `id`, `spot_id`, `revision_id`, `report_id`, `actor_id`, `event`, `note`, `created_at`. Estas listas requieren staff/admin. Consultas privadas sin sesión devuelven `SPOT_AUTH_REQUIRED`, y uso de una consulta staff sin rol devuelve `SPOT_FORBIDDEN`. Un fallo de datos devuelve `SPOT_UNAVAILABLE`.

## Acción de servidor

`mutateSpotAction({operation, spotId?, payload?})` recibe la unión discriminada `SpotCommand`. Los campos adicionales del payload no se persisten. Las escrituras se serializan por spot.

| Operación | Rol y payload | Efecto |
| --- | --- | --- |
| `create` | Miembro, contenido + `slug`, sin ID | Crea spot y revisión draft. Slug único, minúsculas ASCII separadas por guiones, hasta 100 caracteres. |
| `edit` | Propietario, contenido completo | Actualiza draft/changes_requested o crea draft si no existe una revisión abierta. La revisión publicada conserva su contenido hasta aprobar la nueva. |
| `attach_media` | Propietario, `path`, `altText`, `sortOrder` | Vincula objeto ya cargado a la revisión editable. |
| `detach_media` | Propietario, `mediaId` | Quita el vínculo de la revisión editable. |
| `submit` | Propietario, sin payload | Draft/changes_requested a submitted. |
| `claim` | Staff/admin, sin payload | Submitted a in_review, asignado al actor. |
| `approve`, `request_changes`, `reject` | Staff asignado o admin, `revisionId`, `note?` | In_review a approved, changes_requested o rejected. Aprobar cambia la revisión pública vigente sin alterar la visibilidad del spot. Nota obligatoria salvo aprobación. |
| `hide`, `restore` | Staff/admin, `note` | Oculta o restablece la versión aprobada. |
| `favorite` | Miembro, `active: boolean` | Escritura idempotente. Quitar también funciona si el spot se ocultó, devuelve `{spotId,viewerFavorited}`. |
| `report` | Miembro distinto del autor, `reason`, `details?` | Reporta un spot público, devuelve `{spotId,reportId,status:"pending"}`. Único por spot, reportante y motivo. |
| `resolve_report` | Staff/admin, `reportId`, `resolution`, `note` | Cambia un reporte pendiente a dismissed/actioned con auditoría. Ocultar el spot es una operación separada. |

Las demás operaciones devuelven `{spotId,revisionId,revisionStatus,hidden,publishedRevisionId,reportId}`. Los IDs de revisión, publicación y reporte pueden ser nulos, al igual que el estado de revisión cuando la operación no pertenece a una revisión activa. Consultar de nuevo después de escribir para obtener la lista actualizada.

Contenido: `title` (1–120), `description` (1–4000), `category` (museum, track, venue, shop, other), `city` y `region` (1–100), `address?` (hasta 250), `latitude?` (−90 a 90) y `longitude?` (−180 a 180). Las coordenadas se envían juntas o se omiten juntas. Proponer únicamente ubicaciones públicas. Motivos de reporte: privacy, incorrect, spam, rights, other. Detalles y notas admiten hasta 1000 caracteres.

Para medios, el propietario carga con su sesión al bucket privado `spot-media` en `<revisionId>/<uuid>.jpg|png|webp` antes de llamar a `attach_media`. El bucket limita MIME y tamaño a 10 MiB. El texto alternativo tiene 1–200 caracteres y el orden admite 0–7 sin duplicados. Una revisión nueva empieza sin medios y el propietario debe volver a adjuntar los que quiera publicar. Desvincular conserva el archivo privado. La limpieza de huérfanos y validación binaria en servidor quedan pendientes antes de abrir la carga a producción.

| Error | Significado |
| --- | --- |
| `SPOT_AUTH_REQUIRED` | Sesión ausente o no válida. |
| `SPOT_FORBIDDEN` | La sesión carece del rol o propiedad exigidos. |
| `SPOT_NOT_FOUND` | El recurso no existe o no está visible para la operación. |
| `SPOT_INVALID_STATE` | Transición incompatible o revisión desactualizada. Recargar el estado. |
| `SPOT_INVALID_INPUT` | Campos, tipo o valores fuera del contrato. |
| `SPOT_CONFLICT` | Slug ya usado, posición/medio repetido o reporte duplicado. |
| `SPOT_NOTE_REQUIRED` | Falta el motivo obligatorio. |
| `SPOT_INVALID_MEDIA` | Objeto inexistente o ajeno a la revisión. |
| `SPOT_UNAVAILABLE` | Error inesperado de infraestructura o de consulta. |
