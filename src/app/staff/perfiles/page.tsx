import { MockNotice, StaffHeading } from "@/components/staff/staff-ui";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { listProfileReports } from "@/lib/staff-panel/mock";
import { ProfileModeration } from "./profile-moderation";

export default async function ProfilesPage() {
  await requireAdminSection();
  const result = await listProfileReports();
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StaffHeading eyebrow="Admin" title="Moderación de perfiles">
          Oculta la foto, la portada o la bio de un perfil público. El titular no puede restaurarlas con un reemplazo; ocultar y restaurar piden motivo.
        </StaffHeading>
        <MockNotice />
      </div>
      {result.ok ? <ProfileModeration initial={result.data} /> : <p className="text-nota text-peligro">No pudimos cargar los reportes.</p>}
    </div>
  );
}
