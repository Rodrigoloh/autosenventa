import assert from "node:assert/strict";
import test from "node:test";
import { needsAttention, waitingLabel } from "../src/lib/staff-panel/attention";
import { nextWeekMx, toIsoMx, toLocalMx } from "../src/lib/staff-panel/editorial-period";

const now = new Date("2026-12-04T18:00:00Z");
const at = (h: number) => new Date(now.getTime() - h * 3600e3).toISOString();
const item = (id: string, h: number) => ({ id, kind: "listing" as const, title: id, since: at(h), href: `/staff/anuncios/${id}` });

test("requiere atención: solo más de 48 h, la más antigua primero", () => {
  const out = needsAttention([item("a", 50), item("b", 20), item("c", 120), item("d", 48)], now);
  assert.deepEqual(out.map((i) => i.id), ["c", "a", "d"]);
});

test("etiqueta de espera en horas y días", () => {
  assert.equal(waitingLabel(at(53), now), "53 h");
  assert.equal(waitingLabel(at(97), now), "4 d 1 h");
  assert.equal(waitingLabel(at(96), now), "4 d");
});

test("fechas editoriales en hora de Ciudad de México", () => {
  assert.equal(toIsoMx("2026-12-07T00:00"), "2026-12-07T00:00:00-06:00");
  assert.equal(toIsoMx("2026-12-07"), null);
  assert.equal(toLocalMx("2026-12-07T06:00:00Z"), "2026-12-07T00:00");
  // Viernes 4 de diciembre → lunes 7 al lunes 14.
  assert.deepEqual(nextWeekMx(now), { startsAt: "2026-12-07T00:00", endsAt: "2026-12-14T00:00" });
  // Un lunes por la mañana programa el lunes siguiente.
  assert.equal(nextWeekMx(new Date("2026-12-07T15:00:00Z")).startsAt, "2026-12-14T00:00");
});

import type { StaffDashboard } from "../src/app/staff/operations-contract";
import { overviewFromDashboard } from "../src/lib/staff-panel/overview";

const dashboard: StaffDashboard = {
  queue: { pending: 3, inReview: 1, mine: 1, changesRequested: 0, paused: 0 },
  pendingSellerApplications: 2, reportedComments: 1, activePublished: 40, newPublishedThisWeek: 5, newUsersLast7Days: 9,
  weeklyQuota: { used: 5, total: 12, enabled: true, startsAt: "2026-11-30T06:00:00Z", endsAt: "2026-12-07T06:00:00Z" },
  oldestPending: [
    { listingId: "nuevo", title: "Golf 1991", ownerUsername: "ana", submittedAt: at(10) },
    { listingId: "viejo", title: "911 1987", ownerUsername: null, submittedAt: at(100) },
  ],
  recentStaffActions: [
    { id: "listingStatus:1", kind: "listingStatus", at: at(1), actorUsername: "staff", listingId: "x", listingTitle: "Bronco 1974", commentId: null, previousStatus: "in_review", action: "changes_requested" },
    { id: "commentModeration:2", kind: "commentModeration", at: at(2), actorUsername: null, listingId: "y", listingTitle: null, commentId: "c", previousStatus: null, action: "hidden" },
  ],
};

test("inicio desde BR-27: atención, cifras y actividad legibles", () => {
  const admin = overviewFromDashboard(dashboard, true, now);
  assert.deepEqual(admin.attention.map((i) => i.id), ["viejo", "solicitudes", "reportes"]);
  assert.equal(admin.attention[0].title, "911 1987");
  assert.equal(admin.figures.find((f) => f.label === "Cupo semanal")?.value, "5/12");
  assert.deepEqual(admin.activity.map((a) => `${a.actor} ${a.action} ${a.target}`), [
    "@staff pidió cambios en Bronco 1974", "Una cuenta eliminada ocultó un comentario en un anuncio sin título",
  ]);
  const staff = overviewFromDashboard(dashboard, false, now);
  assert.ok(!staff.attention.some((i) => i.kind === "application"));
  assert.ok(!staff.figures.some((f) => f.label === "Solicitudes"));
});
