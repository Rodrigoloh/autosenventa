import { getSellerInviteStats, getSellerProgramSettings } from "@/app/staff/operations-actions";
import { StaffHeading } from "@/components/staff/staff-ui";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { SellerProgramForm } from "./seller-program-form";

export default async function SellersPage() {
  await requireAdminSection();
  const [settings, invites] = await Promise.all([getSellerProgramSettings(), getSellerInviteStats()]);
  return (
    <div className="grid gap-8">
      <StaffHeading eyebrow="Admin" title="Programa de vendedores">
        Con el programa activo, solo publican las cuentas aprobadas o invitadas, y cada semana se aprueba un número fijo de anuncios.
      </StaffHeading>
      {settings.ok
        ? <SellerProgramForm initial={settings.data} invites={invites.ok ? invites.data : null} />
        : <p className="text-nota text-peligro">No pudimos cargar el programa.</p>}
    </div>
  );
}
