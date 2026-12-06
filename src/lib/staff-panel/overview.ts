import type { StaffActivity, StaffDashboard } from "@/app/staff/operations-contract";
import { needsAttention } from "./attention";
import type { ActivityItem, AttentionItem, StaffFigure, StaffOverview } from "./contract";

const nf = new Intl.NumberFormat("es-MX");

const STATUS_ACTION: Record<string, string> = {
  in_review: "tomó para revisión", changes_requested: "pidió cambios en", rejected: "rechazó", approved: "aprobó",
  published: "publicó", paused: "pausó",
};
const COMMENT_ACTION: Record<string, string> = {
  hidden: "ocultó un comentario en", restored: "restauró un comentario en", report_reviewed: "revisó un reporte en",
  report_dismissed: "descartó un reporte en", report_actioned: "atendió un reporte en",
};

function activity(item: StaffActivity): ActivityItem {
  const action = item.kind === "listingStatus" ? STATUS_ACTION[item.action] ?? "cambió el estado de" : COMMENT_ACTION[item.action] ?? "moderó un comentario en";
  return {
    id: item.id,
    actor: item.actorUsername ? `@${item.actorUsername}` : "Una cuenta eliminada",
    action,
    target: item.listingTitle ?? "un anuncio sin título",
    at: item.at,
    href: item.kind === "commentModeration" ? "/staff/comentarios" : `/staff/anuncios/${item.listingId}`,
  };
}

/**
 * Inicio del panel a partir de BR-27. Las solicitudes de vendedor son de admin: staff no las ve.
 * «Requiere atención» lista anuncios con más de 48 h sin revisor (el más antiguo primero) y,
 * al final, los conteos de solicitudes y comentarios reportados que tengan pendientes.
 */
export function overviewFromDashboard(data: StaffDashboard, admin: boolean, now: Date = new Date()): StaffOverview {
  const quota = data.weeklyQuota;
  const figures: StaffFigure[] = [
    { label: "Por revisar", value: nf.format(data.queue.pending), href: "/staff/anuncios?view=pending" },
    { label: "Mis revisiones", value: nf.format(data.queue.mine), href: "/staff/anuncios?view=mine" },
    ...(admin ? [{ label: "Solicitudes", value: nf.format(data.pendingSellerApplications), href: "/staff/solicitudes" }] : []),
    { label: "Comentarios reportados", value: nf.format(data.reportedComments), href: "/staff/comentarios" },
    { label: "Publicados", value: nf.format(data.activePublished), href: "/staff/anuncios?view=published" },
    { label: "Nuevos esta semana", value: nf.format(data.newPublishedThisWeek), href: null },
    { label: "Usuarios nuevos · 7 días", value: nf.format(data.newUsersLast7Days), href: "/staff/usuarios" },
    { label: quota.enabled ? "Cupo semanal" : "Cupo semanal · apagado", value: `${nf.format(quota.used)}/${nf.format(quota.total)}`, href: admin ? "/staff/vendedores" : null },
  ];
  const listings: AttentionItem[] = data.oldestPending.map((item) => ({
    id: item.listingId, kind: "listing",
    title: `${item.title || "Anuncio sin título"}${item.ownerUsername ? ` · @${item.ownerUsername}` : ""}`,
    since: item.submittedAt, href: `/staff/anuncios/${item.listingId}`,
  }));
  const counts: AttentionItem[] = [
    ...(admin && data.pendingSellerApplications ? [{ id: "solicitudes", kind: "application" as const,
      title: `${nf.format(data.pendingSellerApplications)} ${data.pendingSellerApplications === 1 ? "solicitud de vendedor pendiente" : "solicitudes de vendedor pendientes"}`, since: null, href: "/staff/solicitudes" }] : []),
    ...(data.reportedComments ? [{ id: "reportes", kind: "report" as const,
      title: `${nf.format(data.reportedComments)} ${data.reportedComments === 1 ? "comentario reportado" : "comentarios reportados"}`, since: null, href: "/staff/comentarios" }] : []),
  ];
  return { figures, attention: [...needsAttention(listings, now), ...counts], activity: data.recentStaffActions.map(activity) };
}
