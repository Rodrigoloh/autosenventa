# BR-24 · Invitaciones y fila semanal

Importar `getMySellerInvites` y `getWeeklyQueue` de `@/app/seller-access/actions`. Los tipos están en `@/app/seller-access/contract`.

```ts
type SellerInvite = {
  id: string;
  issuedAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  code: string | null;
};

type WeeklyQueueEntry = { listingId: string; queuedAt: string; opensAt: string };

getMySellerInvites(): Promise<SellerResult<SellerInvite[]>>;
getWeeklyQueue(listingIds: string[]): Promise<SellerResult<WeeklyQueueEntry[]>>;
```

`SellerResult<T>` devuelve `{ ok: true, data: T }` o `{ ok: false, code, retryAfterSeconds? }`. El código de invitación se devuelve al emisor mientras siga vigente y sin canjear. Una invitación usada o vencida devuelve `code: null`. Cada código se deriva de una clave privada de la base y sólo su hash se registra en la fila que se usa para el canje. La proyección requiere sesión.

`getWeeklyQueue` admite hasta 100 UUID. Sólo devuelve los anuncios propios enviados o en revisión que entraron en la fila. Las fechas son ISO con zona horaria. `opensAt` estima el lunes en Ciudad de México en que se libera un cupo según la posición y la capacidad; puede adelantarse si alguien sale de la fila. Los IDs ajenos y los anuncios fuera de la fila se omiten. La sesión ausente devuelve `AUTH_REQUIRED` y los argumentos inválidos devuelven `INVALID`.

Con el cupo lleno, el envío sigue el flujo de revisión y se registra en la fila. Staff puede tomar un anuncio y solicitar cambios o rechazarlo mientras espera. Aprobar exige cupo y prioridad de llegada. Los errores de aprobación son `SELLER_WEEKLY_LIMIT` y `SELLER_WEEKLY_QUEUE_ORDER`. Publicar, rechazar o solicitar cambios quita la entrada; una nueva sumisión vuelve a tener su propio turno.
