import { MockNotice, StaffHeading } from "@/components/staff/staff-ui";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { getSellerProgram } from "@/lib/staff-panel/mock";
import { SellerProgramForm } from "./seller-program-form";

export default async function SellersPage() {
  await requireAdminSection();
  const result = await getSellerProgram();
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StaffHeading eyebrow="Admin" title="Programa de vendedores">
          Con el programa activo, solo publican las cuentas aprobadas o invitadas, y cada semana se aprueba un número fijo de anuncios.
        </StaffHeading>
        <MockNotice />
      </div>
      {result.ok ? <SellerProgramForm initial={result.data} /> : <p className="text-nota text-peligro">No pudimos cargar el programa.</p>}
    </div>
  );
}
