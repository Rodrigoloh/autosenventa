import type { AppRole } from "@/lib/constants";

/**
 * Vista del inicio del panel. Se arma con `getStaffDashboard()` de BR-27 (`@/app/staff/operations-contract`)
 * en `overview.ts`; las pantallas no leen el contrato directamente.
 */
export type StaffFigure = { label: string; value: string; href: string | null };
export type AttentionKind = "listing" | "application" | "report";
/** `since` nulo: un conteo (solicitudes o reportes) sin fecha de la más antigua. */
export type AttentionItem = { id: string; kind: AttentionKind; title: string; since: string | null; href: string };
export type ActivityItem = { id: string; actor: string; action: string; target: string; at: string; href: string | null };
export type StaffOverview = { figures: StaffFigure[]; attention: AttentionItem[]; activity: ActivityItem[] };

export const ROLE_LABEL: Record<AppRole, string> = { user: "Usuario", staff: "Staff", admin: "Admin", superadmin: "Superadmin" };
