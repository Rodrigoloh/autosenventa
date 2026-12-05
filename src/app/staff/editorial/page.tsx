import { StaffHeading } from "@/components/staff/staff-ui";
import { getEditorialAdminState } from "@/app/editorial/actions";
import { getPublishedListings } from "@/lib/public-marketplace";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { EditorialManager } from "./editorial-manager";

export default async function EditorialPage() {
  await requireAdminSection();
  const [state, listings] = await Promise.all([getEditorialAdminState(), getPublishedListings().catch(() => [])]);
  const options = listings.map((l) => ({ id: l.id, label: [l.brandName, l.modelName, l.year].filter(Boolean).join(" ") || l.title }));
  return (
    <div className="grid gap-8">
      <StaffHeading eyebrow="Admin" title="Editorial">
        Programa el Auto de la semana y hasta cuatro autos premium con fecha de inicio y fin. Lo que no programes lo completa la selección automática.
      </StaffHeading>
      {state.ok
        ? <EditorialManager initial={state.data} options={options} />
        : <p className="text-nota text-peligro">No pudimos cargar la selección editorial ({state.code}).</p>}
    </div>
  );
}
