import assert from "node:assert/strict";
import test from "node:test";
import { inviteHref, inviteState, sellerLimitMessage } from "../src/lib/seller-access";

test("cupos tipados con el texto acordado", () => {
  assert.equal(sellerLimitMessage("SELLER_ACTIVE_LIMIT", 3), "Ya tienes 3 anuncios activos.");
  assert.equal(sellerLimitMessage("SELLER_WEEKLY_LIMIT"), "Esta semana se llenó el cupo: tu anuncio queda en fila para la próxima semana.");
});

test("estado de las invitaciones y enlace de canje", () => {
  const base = { id: "x", issuedAt: "2026-01-01T00:00:00Z", expiresAt: "2026-02-01T00:00:00Z", code: null };
  const now = Date.parse("2026-01-15T00:00:00Z");
  assert.equal(inviteState({ ...base, redeemedAt: null }, now), "disponible");
  assert.equal(inviteState({ ...base, redeemedAt: "2026-01-10T00:00:00Z" }, now), "usada");
  assert.equal(inviteState({ ...base, redeemedAt: null }, Date.parse("2026-03-01T00:00:00Z")), "vencida");
  assert.equal(inviteHref("DRVN-AB12-CD34", "https://drvn.mx"), "https://drvn.mx/invitacion/DRVN-AB12-CD34");
});
