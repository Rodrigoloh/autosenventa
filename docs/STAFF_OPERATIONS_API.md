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
