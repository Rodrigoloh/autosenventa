import Link from "next/link";
import { listProfileModeration } from "@/app/staff/operations-actions";
import type { ProfileModerationState } from "@/app/staff/operations-contract";
import { StaffHeading } from "@/components/staff/staff-ui";
import { focusRing } from "@/components/ui/styles";
import { requireRole } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { ProfileModeration } from "./profile-moderation";

const STATES: [ProfileModerationState, string][] = [["all", "Todos"], ["visible", "Visibles"], ["hidden", "Ocultos"]];

/** BR-25: staff y admin moderan campos de perfiles públicos. */
export default async function ProfilesPage({ searchParams }: { searchParams: Promise<{ estado?: string; desde?: string }> }) {
  await requireRole(["staff", "admin"]);
  const params = await searchParams;
  const state = STATES.find(([key]) => key === params.estado)?.[0] ?? "all";
  const offset = Math.max(0, Math.min(10_000, Number.parseInt(params.desde ?? "0", 10) || 0));
  const result = await listProfileModeration(state, offset);
  const href = (next: { estado?: ProfileModerationState; desde?: number }) => {
    const query = new URLSearchParams();
    const nextState = next.estado ?? state;
    if (nextState !== "all") query.set("estado", nextState);
    if (next.desde) query.set("desde", String(next.desde));
    return `/staff/perfiles${query.size ? `?${query}` : ""}`;
  };
  return (
    <div className="grid gap-8">
      <StaffHeading eyebrow="Operación" title="Moderación de perfiles">
        Oculta la foto, la portada o la bio de un perfil público. El titular no puede restaurarlas con un reemplazo; ocultar y restaurar piden motivo.
      </StaffHeading>
      <nav aria-label="Filtrar perfiles" className="flex flex-wrap gap-2">
        {STATES.map(([key, label]) => (
          <Link key={key} href={href({ estado: key, desde: 0 })} aria-current={key === state ? "page" : undefined}
            className={cn("min-h-11 rounded-full border px-4 py-2.5 text-nota", key === state ? "border-hueso bg-hueso text-noche" : "border-borde-control text-hueso", focusRing)}>{label}</Link>
        ))}
      </nav>
      {result.ok
        ? <ProfileModeration key={`${state}:${offset}`} initial={result.data.items} />
        : <p className="text-nota text-peligro">No pudimos cargar los perfiles.</p>}
      {result.ok && (offset > 0 || result.data.nextOffset !== null) ? (
        <nav aria-label="Páginas de perfiles" className="flex gap-3">
          {offset > 0 ? <Link href={href({ desde: Math.max(0, offset - 20) })} className={cn("min-h-11 rounded-full border border-borde-control px-5 py-2.5 text-nota", focusRing)}>Anteriores</Link> : null}
          {result.data.nextOffset !== null ? <Link href={href({ desde: result.data.nextOffset })} className={cn("min-h-11 rounded-full border border-borde-control px-5 py-2.5 text-nota", focusRing)}>Siguientes</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
