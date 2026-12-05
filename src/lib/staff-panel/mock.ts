import "server-only";
import type { ProfileReport, SellerProgram, StaffOverview, StaffPanelResult, StaffUser } from "./contract";

/**
 * Adaptador simulado de BR-27: datos ficticios, sin lecturas ni escrituras en la base.
 * Los cambios de rol y del programa solo viven en la pantalla hasta que exista el contrato.
 */
const hoursAgo = (hours: number, now: number) => new Date(now - hours * 3600e3).toISOString();
const fixture = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;

export async function getStaffOverview(now = Date.now()): Promise<StaffPanelResult<StaffOverview>> {
  return {
    ok: true,
    data: {
      counts: { toReview: 7, applications: 4, reports: 2, published: 128, newThisWeek: 9, newUsers: 23, weeklyCapacity: { used: 9, total: 12 } },
      attention: [
        { id: fixture(1), kind: "listing", title: "Anuncio de prueba · Porsche 911 1987", since: hoursAgo(97, now), href: `/staff/anuncios/${fixture(1)}` },
        { id: fixture(2), kind: "application", title: "Solicitud de vendedor · @cuenta_prueba_2", since: hoursAgo(61, now), href: "/staff/vendedores#solicitudes" },
        { id: fixture(3), kind: "report", title: "Reporte de comentario · spam", since: hoursAgo(53, now), href: "/staff/comentarios" },
        { id: fixture(4), kind: "listing", title: "Anuncio de prueba · Honda NSX 1991", since: hoursAgo(20, now), href: `/staff/anuncios/${fixture(4)}` },
      ],
      activity: [
        { id: fixture(10), actor: "@staff_prueba", action: "publicó", target: "Mercedes-Benz 280 SL 1969", at: hoursAgo(1, now), href: null },
        { id: fixture(11), actor: "@staff_prueba", action: "pidió cambios en", target: "Ford Bronco 1974", at: hoursAgo(3, now), href: null },
        { id: fixture(12), actor: "@admin_prueba", action: "programó el Auto de la semana", target: "Toyota Land Cruiser 1998", at: hoursAgo(26, now), href: "/staff/editorial" },
        { id: fixture(13), actor: "@staff_prueba", action: "ocultó un comentario en", target: "Nissan Tsuru 1995", at: hoursAgo(30, now), href: null },
      ],
    },
  };
}

const users: StaffUser[] = [
  { id: fixture(20), username: "admin_prueba", displayName: "Admin de prueba", role: "admin", createdAt: "2026-06-02T17:00:00Z", listings: 0 },
  { id: fixture(21), username: "staff_prueba", displayName: "Staff de prueba", role: "staff", createdAt: "2026-07-14T17:00:00Z", listings: 0 },
  { id: fixture(22), username: "prueba_auto", displayName: "Cuenta de prueba", role: "user", createdAt: "2026-09-21T17:00:00Z", listings: 4 },
  { id: fixture(23), username: "cuenta_prueba_2", displayName: "Segunda cuenta de prueba", role: "user", createdAt: "2026-11-30T17:00:00Z", listings: 1 },
  { id: fixture(24), username: null, displayName: null, role: "user", createdAt: "2026-12-02T17:00:00Z", listings: 0 },
];

export async function searchStaffUsers(query = ""): Promise<StaffPanelResult<StaffUser[]>> {
  const q = query.trim().toLowerCase().replace(/^@/, "");
  return { ok: true, data: q ? users.filter((u) => `${u.username ?? ""} ${u.displayName ?? ""}`.toLowerCase().includes(q)) : users };
}

export async function getSellerProgram(): Promise<StaffPanelResult<SellerProgram>> {
  return { ok: true, data: { enabled: true, weeklyCapacity: 12, invitesPerSeller: 3, invites: { issued: 41, redeemed: 17, expired: 6 } } };
}

export async function listProfileReports(now = Date.now()): Promise<StaffPanelResult<ProfileReport[]>> {
  return {
    ok: true,
    data: [
      { username: "cuenta_prueba_2", displayName: "Segunda cuenta de prueba", field: "bio", reason: "Teléfono en la bio", reportedAt: hoursAgo(5, now), hidden: false, excerpt: "Texto ficticio de prueba con un teléfono 55 0000 0000." },
      { username: "prueba_auto", displayName: "Cuenta de prueba", field: "cover", reason: "Imagen con logotipo de otra marca", reportedAt: hoursAgo(28, now), hidden: false, excerpt: null },
      { username: "prueba_auto", displayName: "Cuenta de prueba", field: "avatar", reason: "Imagen ofensiva", reportedAt: hoursAgo(80, now), hidden: true, excerpt: null },
    ],
  };
}

