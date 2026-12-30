import { getInviteExample, listInvites } from "@/app/invitacion/actions";
import { getSellerInviteStats, getSellerProgramSettings } from "@/app/staff/operations-actions";
import { ExampleListingPicker, InviteList, NewInviteForm } from "@/components/invitacion/staff";
import { StaffHeading, StaffSection } from "@/components/staff/staff-ui";
import { requireRole } from "@/lib/auth";
import { getPublicEnv } from "@/lib/env";
import { SellerProgramForm } from "./seller-program-form";

export const dynamic = "force-dynamic";

/** Admin y superadmin (BR-36 emite solo para ellos; «Equipo fundador», solo superadmin). */
export default async function SellersPage() {
  const viewer = await requireRole(["admin"]);
  const origin = getPublicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const [settings, invites, list, example] = await Promise.all([getSellerProgramSettings(), getSellerInviteStats(), listInvites(0), getInviteExample()]);
  return (
    <div className="grid gap-12">
      <StaffHeading eyebrow="Admin" title="Programa de vendedores">
        Con el programa activo, solo publican las cuentas aprobadas o invitadas, y cada semana se aprueba un número fijo de anuncios.
      </StaffHeading>
      <StaffSection title="Nueva invitación">
        <NewInviteForm superadmin={viewer.role === "superadmin"} origin={origin} />
      </StaffSection>
      <StaffSection title="Invitaciones" aside={list.ok ? <span className="text-nota text-arena">{list.data.total}</span> : null}>
        {list.ok ? <InviteList rows={list.data.items} origin={origin} /> : <p className="text-nota text-peligro">No pudimos cargar las invitaciones.</p>}
      </StaffSection>
      <StaffSection title="Anuncio de ejemplo">
        <p className="max-w-2xl text-nota text-arena">Aparece en la invitación de vendedores como «Así se ve un anuncio en DRVN». Sin ejemplo, la sección no se muestra.</p>
        <ExampleListingPicker current={example.ok ? example.data : null} />
      </StaffSection>
      {settings.ok
        ? <SellerProgramForm initial={settings.data} invites={invites.ok ? invites.data : null} />
        : <p className="text-nota text-peligro">No pudimos cargar el programa.</p>}
    </div>
  );
}
