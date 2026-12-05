import type { AppRole } from "@/lib/constants";

/**
 * Forma provisional de BR-27 (panel operativo). La UI depende solo de estos tipos;
 * cuando Codex suba el contrato, se cambia el adaptador simulado por las acciones reales.
 */
export type StaffCounts = {
  /** Anuncios enviados sin revisor. */
  toReview: number;
  /** Solicitudes de vendedor pendientes (BR-24). */
  applications: number;
  /** Reportes de comentarios pendientes. */
  reports: number;
  published: number;
  /** Anuncios publicados en los últimos 7 días. */
  newThisWeek: number;
  /** Cuentas creadas en los últimos 7 días. */
  newUsers: number;
  /** Cupo semanal de publicaciones: usados de capacidad. */
  weeklyCapacity: { used: number; total: number };
};

export type AttentionKind = "listing" | "application" | "report";
export type AttentionItem = { id: string; kind: AttentionKind; title: string; since: string; href: string };

export type ActivityItem = { id: string; actor: string; action: string; target: string; at: string; href: string | null };

export type StaffOverview = { counts: StaffCounts; attention: AttentionItem[]; activity: ActivityItem[] };

export type StaffUser = {
  id: string;
  username: string | null;
  displayName: string | null;
  role: AppRole;
  createdAt: string;
  listings: number;
};

export type RoleChange = { userId: string; role: AppRole; reason: string };

export type SellerProgram = {
  /** Con el programa apagado, cualquier cuenta puede publicar sin solicitud. */
  enabled: boolean;
  /** Publicaciones que se aprueban por semana. */
  weeklyCapacity: number;
  /** Invitaciones que recibe cada vendedor aprobado. */
  invitesPerSeller: number;
  invites: { issued: number; redeemed: number; expired: number };
};

export type ProfileReport = {
  username: string;
  displayName: string | null;
  field: "avatar" | "cover" | "bio";
  reason: string;
  reportedAt: string;
  hidden: boolean;
  /** Texto de la bio o null para imágenes. */
  excerpt: string | null;
};

export type StaffPanelResult<T> = { ok: true; data: T } | { ok: false; code: "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "UNKNOWN" };

export const ROLE_LABEL: Record<AppRole, string> = { user: "Usuario", staff: "Staff", admin: "Admin" };
