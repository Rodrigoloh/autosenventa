import Link from "next/link";
import { listUsersWithRoles } from "@/app/staff/operations-actions";
import { StaffHeading } from "@/components/staff/staff-ui";
import { focusRing } from "@/components/ui/styles";
import { requireAdminSection } from "@/lib/staff-panel/access";
import { cn } from "@/lib/utils";
import { RoleManager } from "./role-manager";

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ q?: string; desde?: string }> }) {
  const viewer = await requireAdminSection();
  const { q = "", desde } = await searchParams;
  const offset = Math.max(0, Math.min(100_000, Number.parseInt(desde ?? "0", 10) || 0));
  const result = await listUsersWithRoles(q.slice(0, 100), offset);
  const page = (next: number) => `/staff/roles?${new URLSearchParams({ ...(q ? { q } : {}), ...(next ? { desde: String(next) } : {}) })}`;
  return (
    <div className="grid gap-8">
      <StaffHeading eyebrow="Admin" title="Usuarios y roles">
        Cada cambio de rol pide un motivo y queda registrado. No puedes cambiar tu propio rol ni quitar al último admin.
      </StaffHeading>
      <form role="search" className="flex max-w-xl gap-2">
        <label htmlFor="buscar-usuario" className="sr-only">Buscar por usuario o nombre</label>
        <input id="buscar-usuario" name="q" defaultValue={q} placeholder="Buscar por @usuario o nombre"
          className="min-h-11 w-full min-w-0 rounded-full border border-borde-control bg-carbon px-4 text-cuerpo text-hueso placeholder:text-tabaco focus-visible:outline-2 focus-visible:outline-hueso" />
        <button className="min-h-11 shrink-0 rounded-full bg-hueso px-5 text-nota font-medium text-noche focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hueso">Buscar</button>
      </form>
      {result.ok
        ? <RoleManager key={`${q}:${offset}`} users={result.data.items} viewerId={viewer.id} query={q} />
        : <p className="text-nota text-peligro">No pudimos cargar los usuarios.</p>}
      {result.ok && (offset > 0 || result.data.nextOffset !== null) ? (
        <nav aria-label="Páginas de usuarios" className="flex gap-3">
          {offset > 0 ? <Link href={page(Math.max(0, offset - 50))} className={cn("min-h-11 rounded-full border border-borde-control px-5 py-2.5 text-nota", focusRing)}>Anteriores</Link> : null}
          {result.data.nextOffset !== null ? <Link href={page(result.data.nextOffset)} className={cn("min-h-11 rounded-full border border-borde-control px-5 py-2.5 text-nota", focusRing)}>Siguientes</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
