const messages = {
  SELLER_ACCESS_REQUIRED: "Tu cuenta necesita acceso para publicar. Solicita una invitación o el acceso de vendedor.",
  SELLER_ACTIVE_LIMIT: "Llegaste al límite de anuncios activos de tu cuenta.",
  SELLER_WEEKLY_QUEUE_ORDER: "Hay anuncios anteriores en la fila. Revisa primero el que llegó antes.",
  SELLER_WEEKLY_LIMIT: "Se agotó el cupo semanal de nuevas publicaciones. El anuncio sigue en revisión.",
} as const;

export type SellerListingError = keyof typeof messages;

export function sellerListingError(message?: string) {
  if (!message || !Object.hasOwn(messages, message)) return null;
  const code = message as SellerListingError;
  return { code, message: messages[code] };
}
