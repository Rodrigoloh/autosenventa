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
| `detach_media` | Propietario, `mediaId` | Quita el vínculo de la revisión editable. El archivo privado entra en la limpieza de huérfanos. |
| `submit` | Propietario, sin payload | Draft/changes_requested a submitted. |
| `claim` | Staff/admin, sin payload | Submitted a in_review, asignado al actor. |
| `approve`, `request_changes`, `reject` | Staff asignado o admin, `revisionId`, `note?` | In_review a approved, changes_requested o rejected. Aprobar cambia la revisión pública vigente sin alterar la visibilidad del spot. Nota obligatoria salvo aprobación. |
| `hide`, `restore` | Staff/admin, `note` | Oculta o restablece la versión aprobada. |
| `favorite` | Miembro, `active: boolean` | Escritura idempotente. Quitar también funciona si el spot se ocultó, devuelve `{spotId,viewerFavorited}`. |
| `report` | Miembro distinto del autor, `reason`, `details?` | Reporta un spot público, devuelve `{spotId,reportId,status:"pending"}`. Único por spot, reportante y motivo. |
| `resolve_report` | Staff/admin, `reportId`, `resolution`, `note` | Cambia un reporte pendiente a dismissed/actioned con auditoría. Ocultar el spot es una operación separada. |

Las demás operaciones devuelven `{spotId,revisionId,revisionStatus,hidden,publishedRevisionId,reportId}`. Los IDs de revisión, publicación y reporte pueden ser nulos, al igual que el estado de revisión cuando la operación no pertenece a una revisión activa. Consultar de nuevo después de escribir para obtener la lista actualizada.

Contenido: `title` (1–120), `description` (1–4000), `category` (museum, track, venue, shop, other), `city` y `region` (1–100), `address?` (hasta 250), `latitude?` (−90 a 90) y `longitude?` (−180 a 180). Las coordenadas se envían juntas o se omiten juntas. Proponer únicamente ubicaciones públicas. Motivos de reporte: privacy, incorrect, spam, rights, other. Detalles y notas admiten hasta 1000 caracteres.

## Carga de imágenes

Llamar a `uploadSpotMediaAction(formData)` desde `@/app/spots/actions` con `spotId`, `revisionId`, `altText` (1–200 caracteres), `sortOrder` (texto «0» a «7») y `file` (un archivo). El propietario puede cargar en draft o changes_requested. La posición es única y el servidor valida de nuevo la revisión bajo bloqueo después de subir el objeto.

Devuelve `{ok:true,data:{spotId,revisionId,mediaId,width,height}}` con las dimensiones finales. Un error devuelve `{ok:false,error}`. El frontend debe limitar el archivo a 4 MiB antes de invocar la acción. Solicitudes completas por encima de 5 MiB pueden ser rechazadas por Next antes de llegar a la acción. Si ocurre, mostrar el mensaje de tamaño.

Se aceptan JPEG, PNG y WebP estáticos por firma binaria y decodificación. El límite de entrada es 6000 px por lado, 25 MP y 4 MiB. El servidor aplica la orientación EXIF y genera WebP sRGB de hasta 2400 px por lado, sin EXIF/GPS, XMP ni el perfil de color original. Guarda únicamente esa salida. El nombre y el Content-Type del archivo del cliente no determinan el formato. Se bloquean la subida directa al bucket y `attach_media` desde el cliente. Una revisión nueva empieza sin medios.

## Limpieza de medios

El mecanismo elegido es un script manual para operación autorizada, con simulación por defecto. No se agenda cron en esta fase. Usar credenciales de servicio de la instancia revisada en un entorno seguro. `SPOT_CLEANUP_SUPABASE_URL` y `SPOT_CLEANUP_SERVICE_ROLE_KEY` se leen del entorno.

    node scripts/spot-media-cleanup.mjs
    node scripts/spot-media-cleanup.mjs --apply --confirm-origin=https://<instancia>.supabase.co

La simulación muestra hasta 100 candidatos con su motivo. `unlinked` indica un objeto de más de 24 horas sin fila en `spot_media`. Incluye subidas fallidas y archivos desvinculados. `rejected` indica un medio de revisión rechazada cuando el rechazo y el objeto superan los 90 días. `rejected_missing` recupera un borrado previo del objeto pendiente de retirar su vínculo. Las cargas nuevas sólo pueden adjuntarse durante su primera hora, dentro del margen de 24 horas. La ejecución elimina mediante la API de Storage, y sólo retira la fila de un rechazo vencido tras comprobar que el objeto ya no existe. Conserva revisiones y eventos para auditoría. Repetir el script para más lotes. Los borradores activos, los medios publicados y las revisiones aprobadas históricas conservan sus vínculos.

Antes de aplicar esta migración a una instancia que ya aceptó imágenes con el flujo preliminar, revisar sus adjuntos existentes. La migración aborta si detecta filas heredadas para evitar servir originales sin normalizar. En un esquema nuevo se aplican ambas migraciones en orden.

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
| `SPOT_MEDIA_FILE_REQUIRED` | Selecciona una imagen no vacía. |
| `SPOT_MEDIA_TOO_LARGE` | Usa una imagen de hasta 4 MiB. |
| `SPOT_MEDIA_UNSUPPORTED_TYPE` | Usa un JPEG, PNG o WebP estático válido. |
| `SPOT_MEDIA_DIMENSIONS` | Usa una imagen de hasta 6000 px por lado y 25 megapíxeles. |
| `SPOT_MEDIA_INVALID_IMAGE` | La imagen está dañada o no se pudo decodificar. Exporta el archivo otra vez. |
