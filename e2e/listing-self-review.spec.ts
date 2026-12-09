import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers, setRolePrivileged } from "./support";

for (const role of ["staff", "admin"] as const) {
  test(`${role} no puede tomar ni decidir la revisión de su propio anuncio`, async ({ page }) => {
    const admin = adminClient();
    const owner = await createConfirmedUser(admin, `own-listing-${role}`);
    const listingIds: string[] = [];
    const message = "Otra persona de staff debe revisar tu anuncio.";

    try {
      await setRolePrivileged(owner.id, role);
      const { data: submitted, error: submitError } = await admin.from("listings")
        .insert({ owner_id: owner.id, title: "Anuncio propio en cola E2E", status: "submitted" })
        .select("id").single();
      expect(submitError).toBeNull();
      listingIds.push(submitted!.id);

      const { data: legacy, error: legacyError } = await admin.from("listings")
        .insert({
          owner_id: owner.id, title: "Anuncio propio con asignación anterior E2E",
          status: "in_review", reviewer_id: owner.id, review_started_at: new Date().toISOString(),
        }).select("id").single();
      expect(legacyError).toBeNull();
      listingIds.push(legacy!.id);

      await page.goto("/login");
      await page.getByLabel("Correo").fill(owner.email);
      await page.getByLabel("Contraseña").fill(owner.password);
      await page.getByRole("button", { name: "Ingresar" }).click();
      await expect(page).toHaveURL(/\/staff$/);

      // Sin controles en su propio anuncio: ni «Tomar revisión» ni decisiones; solo el aviso (la base también lo rechaza).
      for (const id of [submitted!.id, legacy!.id]) {
        await page.goto(`/staff/anuncios/${id}`);
        await expect(page.getByText(message, { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: /Tomar revisión|Aprobar y publicar|Pedir cambios|Rechazar|Publicar \(autoaprobación\)/ })).toHaveCount(0);
      }

      const { data: statuses } = await admin.from("listings").select("id,status").in("id", listingIds);
      expect(statuses).toEqual(expect.arrayContaining([
        { id: submitted!.id, status: "submitted" }, { id: legacy!.id, status: "in_review" },
      ]));
    } finally {
      if (listingIds.length) {
        expect((await admin.from("listings").delete().in("id", listingIds)).error).toBeNull();
      }
      await deleteUsers(admin, [owner.id]);
    }
  });
}
