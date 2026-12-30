/** Invitaciones de fundadores (BR-36): tipos de la interfaz y textos. */
export type InviteType = "seller_founder" | "staff_founder" | "seller";
export type InviteStatus = "enviada" | "abierta" | "aceptada" | "vencida" | "revocada" | "Pidió otra";
export type InviteLandingState = "valida" | "vencida" | "usada_dueno" | "usada" | "invalida";

export type InviteCard = { id: string; folio: string | null; title: string; priceMxn: number | null; city: string | null; cover: { url: string; width: number; height: number } | null };
export type InvitePreview =
  | { status: "invalid" }
  | { status: "valid" | "expired" | "used"; type: InviteType; carLabel: string | null; founderSeries: "VF" | "EF" | null; founderNumber: number | null; expiresAt: string; redeemedByMe: boolean; exampleListing: InviteCard | null };
export type IssuedInvite = { id: string; type: InviteType; founderSeries: "VF" | "EF" | null; founderNumber: number | null; folio: string | null; code: string; link: string; expiresAt: string };
export type InviteRow = {
  id: string; type: InviteType; folio: string | null; inviteeName: string | null; carLabel: string | null; phone: string | null; messengerUrl: string | null;
  internalNote: string | null; issuedAt: string; openedAt: string | null; acceptedAt: string | null; expiresAt: string; revokedAt: string | null; renewalRequestedAt?: string | null; status: InviteStatus;
};
export type InviteResult<T> = { ok: true; data: T } | { ok: false; code: string };

export const TYPE_LABEL: Record<InviteType, string> = {
  seller_founder: "Vendedor fundador",
  staff_founder: "Equipo fundador",
  seller: "Vendedor",
};
export const INVITE_DAYS = [7, 14, 30] as const;

const pad = (n: number) => String(n).padStart(2, "0");
/** «Vendedor fundador No. 07» · «Equipo fundador No. 02» · «Vendedor». */
export const typeWithNumber = (type: InviteType, number: number | null) =>
  number && type !== "seller" ? `${TYPE_LABEL[type]} No. ${pad(number)}` : TYPE_LABEL[type];
/** Texto de la placa: «FUNDADOR · 07» / «EQUIPO · 02». */
export const plateText = (type: InviteType, number: number | null) =>
  type === "seller" || !number ? null : `${type === "staff_founder" ? "EQUIPO" : "FUNDADOR"} · ${pad(number)}`;

export const formatInviteDate = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(iso));

export function landingState(preview: InvitePreview): InviteLandingState {
  if (preview.status === "invalid") return "invalida";
  if (preview.status === "expired") return "vencida";
  if (preview.status === "used") return preview.redeemedByMe ? "usada_dueno" : "usada";
  return "valida";
}

/** Mensaje listo para copiar, en voz Equipo DRVN. `link` absoluto. */
export function inviteMessage(invite: { type: InviteType; founderNumber: number | null; name: string | null; carLabel: string | null; link: string; expiresAt: string }) {
  const date = formatInviteDate(invite.expiresAt);
  const hi = invite.name ? `Hola ${invite.name}, somos el Equipo DRVN.` : "Hola, somos el Equipo DRVN.";
  if (invite.type === "staff_founder") {
    return `${hi} Estamos armando un lugar en México solo para autos interesantes y queremos que seas parte del equipo fundador: revisar los anuncios antes de que salgan y cuidar la conversación. Te apartamos el lugar No. ${pad(invite.founderNumber ?? 0)}: ${invite.link}. La invitación vence el ${date}.`;
  }
  const car = invite.carLabel ? `tu ${invite.carLabel}` : "tu auto";
  const seat = invite.type === "seller_founder" && invite.founderNumber
    ? `Te apartamos el lugar de vendedor fundador No. ${pad(invite.founderNumber)}: ${invite.link}.`
    : `Aquí está tu invitación: ${invite.link}.`;
  return `${hi} Estamos armando un lugar en México solo para autos interesantes, y nos encantaría que ${car} fuera de los primeros. ${seat} Publicar es gratis y tu anuncio de Facebook puede seguir activo. La invitación vence el ${date}.`;
}

export const whatsappHref = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
export const messengerHref = (value: string) => (/^https?:\/\//.test(value) ? value : `https://${value.replace(/^\/+/, "")}`);
export const publishedMessage = (folio: string, link: string) => `Tu ${folio} ya está publicado en DRVN: ${link}`;
/** «VF-08» → 8. */
export const folioNumber = (folio: string | null) => (folio ? Number(folio.split("-")[1]) || null : null);
