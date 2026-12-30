/**
 * Invitaciones de fundadores (propuesta, paso 1). Tipos y textos de la interfaz; el contrato real lo define Codex.
 * TODO(BR-36): sustituir por los tipos de la RPC cuando el contrato esté en main.
 */
export type InviteKind = "vendedor_fundador" | "equipo_fundador" | "vendedor";
export type InviteStatus = "enviada" | "abierta" | "aceptada" | "vencida" | "revocada";
export type InviteLandingState = "valida" | "vencida" | "usada_dueno" | "usada" | "invalida";

export type InviteView = {
  kind: InviteKind;
  number: number | null;
  name: string;
  car: string | null;
  link: string;
  expiresAt: string;
};

export const KIND_LABEL: Record<InviteKind, string> = {
  vendedor_fundador: "Vendedor fundador",
  equipo_fundador: "Equipo fundador",
  vendedor: "Vendedor",
};

const pad = (n: number) => String(n).padStart(2, "0");
/** «Vendedor fundador No. 07» · «Equipo fundador No. 02» · «Vendedor». */
export const kindWithNumber = (kind: InviteKind, number: number | null) =>
  number && kind !== "vendedor" ? `${KIND_LABEL[kind]} No. ${pad(number)}` : KIND_LABEL[kind];
/** Folio interno de staff: VF-08 / EF-02 / V-… */
export const inviteFolio = (kind: InviteKind, number: number | null) =>
  number ? `${kind === "equipo_fundador" ? "EF" : "VF"}-${pad(number)}` : "V";
/** Texto de la placa: «FUNDADOR · 07» / «EQUIPO · 02». */
export const plateText = (kind: InviteKind, number: number | null) =>
  kind === "vendedor" || !number ? null : `${kind === "equipo_fundador" ? "EQUIPO" : "FUNDADOR"} · ${pad(number)}`;

export const formatInviteDate = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Mensaje listo para copiar, en voz Equipo DRVN. */
export function inviteMessage(invite: InviteView) {
  const date = formatInviteDate(invite.expiresAt);
  const hi = `Hola ${invite.name}, somos el Equipo DRVN.`;
  if (invite.kind === "equipo_fundador") {
    return `${hi} Estamos armando un lugar en México solo para autos interesantes y queremos que seas parte del equipo fundador: revisar los anuncios antes de que salgan y cuidar la conversación. Te apartamos el lugar No. ${pad(invite.number ?? 0)}: ${invite.link}. La invitación vence el ${date}.`;
  }
  const car = invite.car ? `tu ${invite.car}` : "tu auto";
  const seat = invite.kind === "vendedor_fundador" && invite.number
    ? `Te apartamos el lugar de vendedor fundador No. ${pad(invite.number)}: ${invite.link}.`
    : `Aquí está tu invitación: ${invite.link}.`;
  return `${hi} Estamos armando un lugar en México solo para autos interesantes, y nos encantaría que ${car} fuera de los primeros. ${seat} Publicar es gratis y tu anuncio de Facebook puede seguir activo. La invitación vence el ${date}.`;
}

export const whatsappHref = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
export const publishedMessage = (folio: string, link: string) => `Tu ${folio} ya está publicado en DRVN: ${link}`;
