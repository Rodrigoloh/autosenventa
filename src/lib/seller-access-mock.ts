import type { SellerAccess, SellerAccessAdapter, SellerApplication, SellerInvite } from "@/lib/seller-access";

/**
 * Adaptador simulado de BR-24. Escenarios: "sin-acceso", "pendiente", "aprobado", "fundador", "cupo-lleno" o "en-fila".
 * El servidor lee DRVN_MOCK_SELLER (solo local) con `mockSellerScenario()` y se lo pasa a las pantallas,
 * que crean su propia instancia: el estado vive en memoria y no se guarda nada.
 */
export type MockSellerScenario = "sin-acceso" | "pendiente" | "aprobado" | "fundador" | "cupo-lleno" | "en-fila";
const SCENARIOS: MockSellerScenario[] = ["sin-acceso", "pendiente", "aprobado", "fundador", "cupo-lleno", "en-fila"];
export function mockSellerScenario(): MockSellerScenario {
  const value = process.env.DRVN_MOCK_SELLER as MockSellerScenario | undefined;
  return value && SCENARIOS.includes(value) ? value : "sin-acceso";
}

const now = () => new Date().toISOString();
const day = 86_400_000;

export function createMockSellerAccess(current: MockSellerScenario): SellerAccessAdapter {
const scenario = () => current;

let application: SellerAccess["application"] = scenario() === "pendiente"
  ? { id: "00000000-0000-4000-8000-000000009001", status: "pending", submittedAt: now(), reviewedAt: null, reason: null } : null;
let source: SellerAccess["source"] = ["aprobado", "fundador", "cupo-lleno", "en-fila"].includes(scenario()) ? "staff" : null;
const invites: SellerInvite[] = [
  { id: "inv-1", issuedAt: new Date(Date.now() - 9 * day).toISOString(), expiresAt: new Date(Date.now() + 21 * day).toISOString(), redeemedAt: new Date(Date.now() - 4 * day).toISOString(), code: null },
  { id: "inv-2", issuedAt: new Date(Date.now() - 9 * day).toISOString(), expiresAt: new Date(Date.now() + 21 * day).toISOString(), redeemedAt: null, code: "DRVN-K7P2-M4QX" },
  { id: "inv-3", issuedAt: new Date(Date.now() - 40 * day).toISOString(), expiresAt: new Date(Date.now() - 10 * day).toISOString(), redeemedAt: null, code: null },
];
const queue: SellerApplication[] = [
  { id: "00000000-0000-4000-8000-000000009101", username: "garage_norte", brand: "Datsun", model: "240Z", year: 1972, city: "Saltillo, Coahuila",
    description: "Dato ficticio. Matching numbers, pintura original en la mayor parte y bitácora de servicios desde 1998.", status: "pending",
    photoUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/img/00000000-0000-4000-8000-000000000101/0.jpg`, submittedAt: new Date(Date.now() - 2 * day).toISOString(), reviewedAt: null, reviewedBy: null, reason: null },
  { id: "00000000-0000-4000-8000-000000009102", username: "ana_rally", brand: "Lancia", model: "Delta HF Integrale", year: 1991, city: "CDMX",
    description: "Dato ficticio. Importado en 2015, papeles en regla y restauración mecánica completa documentada.", status: "pending",
    photoUrl: null, submittedAt: new Date(Date.now() - 5 * 3600_000).toISOString(), reviewedAt: null, reviewedBy: null, reason: null },
];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function access(): SellerAccess {
  return {
    programEnabled: true, canCreateListing: Boolean(source), source, isFoundingSeller: scenario() === "fundador",
    inviteAllowance: source ? 3 : 0, activeLimit: 3, activeCount: scenario() === "cupo-lleno" ? 3 : source ? 1 : 0, application,
  };
}

return {
  async getMySellerAccess() { return { ok: true, data: access() }; },
  async applyToSell(formData) {
    await wait(500);
    if (source) return { ok: false, code: "ALREADY_APPROVED" };
    if (application?.status === "pending") return { ok: false, code: "PENDING" };
    const description = String(formData.get("description") ?? "").trim();
    const photo = formData.get("photo");
    if (!(photo instanceof File) || !photo.size || photo.size > 4 * 1024 * 1024) return { ok: false, code: "INVALID_PHOTO" };
    if (description.length < 20 || !formData.get("brand") || !formData.get("model") || !formData.get("city")) return { ok: false, code: "INVALID" };
    application = { id: "00000000-0000-4000-8000-000000009001", status: "pending", submittedAt: now(), reviewedAt: null, reason: null };
    return { ok: true, data: { id: application.id, status: "pending" } };
  },
  async listSellerApplications(status = "pending") { return { ok: true, data: { items: queue.filter((item) => item.status === status), nextOffset: null } }; },
  async reviewSellerApplication(id, decision, reason = "") {
    await wait(400);
    const item = queue.find((entry) => entry.id === id);
    if (!item) return { ok: false, code: "NOT_FOUND" };
    if (item.status !== "pending") return { ok: false, code: "CONFLICT" };
    if (decision === "rejected" && !reason.trim()) return { ok: false, code: "INVALID" };
    Object.assign(item, { status: decision, reason: reason.trim() || null, reviewedAt: now() });
    return { ok: true, data: { id, status: decision } };
  },
  async getMySellerInvites() { return source ? { ok: true, data: invites } : { ok: false, code: "FORBIDDEN" }; },
  async issueSellerInvites() {
    if (!source) return { ok: false, code: "FORBIDDEN" };
    const code = `DRVN-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const issued = { id: `inv-${invites.length + 1}`, code, expiresAt: new Date(Date.now() + 30 * day).toISOString() };
    invites.unshift({ id: issued.id, issuedAt: now(), expiresAt: issued.expiresAt, redeemedAt: null, code });
    return { ok: true, data: [issued] };
  },
  async redeemSellerInvite(code) {
    await wait(400);
    if (/vencid/i.test(code)) return { ok: false, code: "EXPIRED_INVITE" };
    if (!/^DRVN-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code.trim())) return { ok: false, code: "INVALID_INVITE" };
    source = "invite";
    return { ok: true, data: access() };
  },
  async getFoundingSeller() { return scenario() === "fundador"; },
  async getWeeklyQueue(listingIds) {
    // "en-fila": el primer anuncio queda en fila hasta el lunes siguiente.
    if (scenario() !== "en-fila" || !listingIds.length) return { ok: true, data: [] };
    const opens = new Date(); opens.setDate(opens.getDate() + ((8 - opens.getDay()) % 7 || 7)); opens.setHours(9, 0, 0, 0);
    return { ok: true, data: [{ listingId: listingIds[0], queuedAt: now(), opensAt: opens.toISOString() }] };
  },
};
}
