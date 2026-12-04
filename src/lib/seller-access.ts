/**
 * Acceso de vendedores (BR-24). Los tipos replican src/app/seller-access/contract.ts de origin/backend/br-24;
 * cuando esa rama esté integrada se importan de @/app/seller-access/actions y este adaptador simulado se quita.
 */
export type SellerApplicationStatus = "pending" | "approved" | "rejected";
export type SellerAccessSource = "staff" | "invite" | "legacy";
export type SellerError =
  | "AUTH_REQUIRED" | "EMAIL_UNCONFIRMED" | "FORBIDDEN" | "INVALID" | "INVALID_PHOTO"
  | "NOT_FOUND" | "PENDING" | "CONFLICT" | "ALREADY_APPROVED"
  | "INVALID_INVITE" | "EXPIRED_INVITE" | "RATE_LIMITED" | "UNKNOWN";
export type SellerResult<T> = { ok: true; data: T } | { ok: false; code: SellerError; retryAfterSeconds?: number };

export type SellerAccess = {
  programEnabled: boolean;
  canCreateListing: boolean;
  source: SellerAccessSource | null;
  isFoundingSeller: boolean;
  inviteAllowance: number;
  activeLimit: number;
  activeCount: number;
  application: { id: string; status: SellerApplicationStatus; submittedAt: string; reviewedAt: string | null; reason: string | null } | null;
};
export type SellerDecision = { id: string; status: SellerApplicationStatus };
/**
 * Acordado (pendiente en el contrato): el dueño recibe el código mientras la invitación está vigente;
 * usada o vencida, `code` es null.
 */
export type SellerInvite = { id: string; issuedAt: string; expiresAt: string; redeemedAt: string | null; code: string | null };
/**
 * Acordado (forma provisional hasta el contrato): con el cupo semanal lleno, el anuncio no se rechaza;
 * queda en fila y se publica cuando abre la semana siguiente.
 */
export type WeeklyQueueEntry = { listingId: string; queuedAt: string; opensAt: string };
export type IssuedSellerInvite = { id: string; code: string; expiresAt: string };
export type SellerApplication = {
  id: string; username: string | null; brand: string; model: string; year: number; city: string; description: string;
  status: SellerApplicationStatus; photoUrl: string | null; submittedAt: string; reviewedAt: string | null; reviewedBy: string | null; reason: string | null;
};
export type SellerApplicationPage = { items: SellerApplication[]; nextOffset: number | null };

/** Errores al crear o enviar un anuncio (src/lib/seller-listing-errors.ts de BR-24). */
export type SellerListingError = "SELLER_ACCESS_REQUIRED" | "SELLER_ACTIVE_LIMIT" | "SELLER_WEEKLY_LIMIT";

export type SellerAccessAdapter = {
  getMySellerAccess(): Promise<SellerResult<SellerAccess>>;
  applyToSell(formData: FormData): Promise<SellerResult<SellerDecision>>;
  listSellerApplications(status?: SellerApplicationStatus, offset?: number): Promise<SellerResult<SellerApplicationPage>>;
  reviewSellerApplication(id: string, decision: "approved" | "rejected", reason?: string): Promise<SellerResult<SellerDecision>>;
  getMySellerInvites(): Promise<SellerResult<SellerInvite[]>>;
  issueSellerInvites(): Promise<SellerResult<IssuedSellerInvite[]>>;
  redeemSellerInvite(code: string): Promise<SellerResult<SellerAccess>>;
  getFoundingSeller(username: string): Promise<boolean>;
  /** Anuncios del dueño que están en fila por el cupo semanal. */
  getWeeklyQueue(listingIds: string[]): Promise<SellerResult<WeeklyQueueEntry[]>>;
};

export const APPLICATION_LIMITS = { descriptionMin: 20, descriptionMax: 600, photoMaxBytes: 4 * 1024 * 1024 } as const;

/** Textos de error para quien solicita, canjea o revisa. */
export const SELLER_ERROR_TEXT: Record<SellerError, string> = {
  AUTH_REQUIRED: "Entra a tu cuenta para continuar.",
  EMAIL_UNCONFIRMED: "Confirma tu correo antes de solicitar.",
  FORBIDDEN: "No tienes permiso para hacer esto.",
  INVALID: "Revisa los datos: falta algo o no es válido.",
  INVALID_PHOTO: "La foto debe ser JPG, PNG o WebP de hasta 4 MB.",
  NOT_FOUND: "No encontramos esa solicitud.",
  PENDING: "Ya tienes una solicitud en revisión.",
  CONFLICT: "Alguien más la revisó primero. Recarga la lista.",
  ALREADY_APPROVED: "Tu cuenta ya puede publicar.",
  INVALID_INVITE: "Ese código no es válido o ya se usó.",
  EXPIRED_INVITE: "Esa invitación ya venció. Pide otra a quien te la dio.",
  RATE_LIMITED: "Demasiados intentos. Espera un momento.",
  UNKNOWN: "Algo falló. Intenta de nuevo.",
};

/** Cupos al crear o enviar un anuncio. */
export function sellerLimitMessage(code: SellerListingError, activeLimit = 3) {
  if (code === "SELLER_ACTIVE_LIMIT") return `Ya tienes ${activeLimit} anuncios activos.`;
  if (code === "SELLER_WEEKLY_LIMIT") return "Esta semana se llenó el cupo: tu anuncio queda en fila para la próxima semana.";
  return "Tu cuenta necesita acceso para publicar. Solicítalo o canjea una invitación.";
}

export function inviteState(invite: SellerInvite, now = Date.now()) {
  if (invite.redeemedAt) return "usada" as const;
  return new Date(invite.expiresAt).getTime() <= now ? "vencida" as const : "disponible" as const;
}

export function inviteHref(code: string, origin = "") {
  return `${origin}/invitacion/${encodeURIComponent(code)}`;
}

/** Texto de un error de acción de anuncio: si trae código de cupo (BR-24), usa el texto acordado. */
export function listingActionErrorText(state: { message?: string; code?: string }, activeLimit = 3) {
  const code = state.code as SellerListingError | undefined;
  return code && ["SELLER_ACCESS_REQUIRED", "SELLER_ACTIVE_LIMIT", "SELLER_WEEKLY_LIMIT"].includes(code) ? sellerLimitMessage(code, activeLimit) : state.message;
}
