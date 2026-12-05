# BR-27 · Panel operativo

Importar acciones de `@/app/staff/operations-actions` y tipos de `@/app/staff/operations-contract`. Todas las acciones usan la sesión de la solicitud y devuelven `{ ok: true, data: T }` o `{ ok: false, code }`.

| Acción | Permiso | Datos |
| --- | --- | --- |
| `getStaffDashboard()` | Staff y admin | `StaffDashboard`. Lee las tablas públicas con los permisos del invocador y RLS. Para las métricas privadas de BR-24 usa una función de agregados acotada a staff. |
| `listUsersWithRoles(query?, offset?)` | Admin | `{ items, nextOffset }`. Hasta 50 perfiles ordenados del alta más reciente. Busca por username o nombre visible sin distinguir mayúsculas, o por UUID exacto. Cada entrada trae `id, username, displayName, role, createdAt`. |
| `setUserRole(userId, role, reason)` | Admin | `{ userId, role }` con el rol resultante. Roles `user`, `staff` y `admin`. Motivo obligatorio de 1 a 500 caracteres. El cambio y su auditoría son atómicos. Repetir el rol vigente devuelve éxito y conserva un solo registro del cambio. |
| `getSellerProgramSettings()` | Admin | `{ enabled, weeklyLimit, activeListingLimit, invitesPerSeller }`. |
| `updateSellerProgramSettings(settings)` | Admin | Recibe y devuelve los mismos cuatro campos. Cupo semanal entero de 1 a 100 000, anuncios activos por cuenta de 1 a 1 000 e invitaciones por vendedor de 0 a 50. Audita únicamente cambios efectivos. |

`StaffDashboard.queue` contiene `pending, inReview, mine, changesRequested, paused`. Pendiente significa enviado y sin asignación. El resumen agrega `pendingSellerApplications`, `reportedComments` (comentarios distintos con al menos un reporte pendiente), `activePublished`, `newPublishedThisWeek` (primeras publicaciones de esta semana que siguen visibles), `newUsersLast7Days` y `weeklyQuota`. El cupo incluye `used, total, enabled, startsAt, endsAt`. El contador de cupo conserva las primeras publicaciones de la semana aunque se pausen después. La semana inicia el lunes a las 00:00 de Ciudad de México.

`oldestPending` trae hasta 10 entradas `{ listingId, title, ownerUsername, submittedAt }` en orden de llegada. Usa la fecha de creación para filas históricas sin envío registrado.

`recentStaffActions` devuelve las 20 entradas más recientes de los cambios de estado propios del flujo de staff y de la moderación de comentarios. Cada entrada lleva `id, kind, at, actorUsername, listingId, commentId, previousStatus, action`. En `listingStatus`, `action` es el nuevo estado y `commentId` es nulo. En `commentModeration`, `action` es la acción de moderación y `previousStatus` es nulo. Las fechas son ISO con zona horaria. El feed omite el texto moderado, las notas privadas y los reportantes.

Errores tipados: `AUTH_REQUIRED` (sin sesión), `FORBIDDEN` (rol insuficiente), `INVALID` (argumentos), `NOT_FOUND` (perfil inexistente), `LAST_ADMIN` (se intentó quitar el rol del último admin), `UNKNOWN` (fallo de consulta). Los cambios de rol se serializan en la base. Los cambios de configuración se aplican a operaciones siguientes y no revocan invitaciones ni retiran publicaciones que ya existan.

La migración depende de BR-24. La llamada anterior de dos argumentos para cambiar rol sigue disponible y registra un motivo de compatibilidad. La interfaz nueva debe enviar el motivo explícito.

## Solicitudes de vendedores y perfiles

| Acción | Permiso | Contrato |
| --- | --- | --- |
| `listSellerApplications(status = "pending", offset = 0)` | Admin | En `@/app/seller-access/actions`. Devuelve `SellerApplicationPage` con hasta 20 solicitudes y `nextOffset`. Los estados son `pending`, `approved` y `rejected`. Cada fila incluye ID, username, ficha del auto, motivo, fechas, ID de quien revisó y `photoUrl` firmada por cinco minutos o nula. |
| `reviewSellerApplication(id, decision, reason)` | Admin | En el mismo módulo. Devuelve `SellerDecision` con ID y nuevo estado. Motivo obligatorio al aprobar (1 a 1000 caracteres) o rechazar (10 a 1000), después de recortar espacios. Un intento de resolver otra vez devuelve `CONFLICT`. El admin no decide su propia solicitud. |
| `getSellerInviteStats()` | Admin | En `@/app/staff/operations-actions`. Devuelve `{ issued, redeemed, expired }`. Emitidas incluye todas las invitaciones registradas. Vencidas cuenta las que vencieron sin canjearse. |
| `listProfileModeration(state = "all", offset = 0)` | Staff y admin | En `@/app/staff/operations-actions`. Devuelve `{ items, nextOffset }`, hasta 20 campos. Admite `all`, `visible` o `hidden`. Incluye campos con contenido y campos ocultos aunque el titular haya quitado el contenido. |
| `moderateProfileField(username, field, hidden, reason)` | Staff y admin | En `@/app/public-profile/actions`. Devuelve `{ ok: true }` o `{ ok: false, error }`. Conserva el contrato de BR-25 y pide motivo de 1 a 500 caracteres. |

Cada elemento de `listProfileModeration` trae `username, displayName, field, excerpt, hidden, reason, moderatedAt, imageUrl`. `field` es `avatar`, `cover` o `bio`. `excerpt` es la bio actual o nulo. `reason` y `moderatedAt` provienen de la última acción de moderación y pueden ser nulos. `imageUrl` es una vista previa firmada por dos minutos, también para personal autorizado que necesita inspeccionar una imagen oculta. Puede ser nula; se mantiene el respaldo visual. La acción de servidor omite los paths internos. El directorio agrega `listings`, el número de anuncios de cada perfil que no están en proceso de borrado. `listUsersWithRoles` acepta el prefijo `@`.

## Adaptación del panel de CC desde e8e674b

- `StaffOverview.counts` pasa a los campos de `StaffDashboard`. `toReview` corresponde a `queue.pending`, `reports` cuenta comentarios distintos con reportes pendientes y `newThisWeek` usa la semana calendario de Ciudad de México. `weeklyCapacity` se obtiene de `weeklyQuota`.
- `attention` se arma con `oldestPending`. Para solicitudes y comentarios reportados usa los conteos y enlaza a sus secciones. La cola de solicitudes es de admin y la de comentarios existente es de staff/admin.
- `activity` se arma con `recentStaffActions`. Usa `actorUsername`, `listingTitle` (nulo si el título no está disponible), `listingId` y, para comentarios, `commentId`. La UI traduce los códigos y genera los enlaces. Las acciones editoriales quedan en el historial de BR-19.
- El directorio devuelve una página de `items` con `nextOffset`. El formulario de roles conserva `userId, role, reason` y puede mostrar mensajes para `NOT_FOUND` y `LAST_ADMIN`.
- Para el programa, `weeklyCapacity` pasa a `weeklyLimit`. Usa `activeListingLimit` en el formulario y lee `invites` mediante `getSellerInviteStats()`.
- La lista de perfiles muestra campos actuales y su estado de moderación. Sustituye `reportedAt` por `moderatedAt`, que puede ser nulo, y usa `reason` como motivo de moderación. BR-25 no genera reportes de usuarios sobre perfiles.
