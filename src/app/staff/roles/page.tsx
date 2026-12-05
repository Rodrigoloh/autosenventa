import { MockNotice, StaffHeading } from "@/components/staff/staff-ui";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { searchStaffUsers } from "@/lib/staff-panel/mock";
import { RoleManager } from "./role-manager";

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const viewer = await requireAdminSection();
  const { q = "" } = await searchParams;
  const result = await searchStaffUsers(q);
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StaffHeading eyebrow="Admin" title="Usuarios y roles">
          Cada cambio de rol pide un motivo y queda registrado. No puedes cambiar tu propio rol.
        </StaffHeading>
        <MockNotice />
      </div>
      <form role="search" className="flex max-w-xl gap-2">
        <label htmlFor="buscar-usuario" className="sr-only">Buscar por usuario o nombre</label>
        <input id="buscar-usuario" name="q" defaultValue={q} placeholder="Buscar por @usuario o nombre"
          className="min-h-11 w-full min-w-0 rounded-full border border-borde-control bg-carbon px-4 text-cuerpo text-hueso placeholder:text-tabaco focus-visible:outline-2 focus-visible:outline-hueso" />
        <button className="min-h-11 shrink-0 rounded-full bg-hueso px-5 text-nota font-medium text-noche focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hueso">Buscar</button>
      </form>
      {result.ok
        ? <RoleManager key={q} users={result.data} viewerId={viewer.id} query={q} />
        : <p className="text-nota text-peligro">No pudimos cargar los usuarios.</p>}
    </div>
  );
}
