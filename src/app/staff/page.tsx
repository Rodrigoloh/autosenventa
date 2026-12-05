import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { MockNotice, StaffHeading, StaffSection } from "@/components/staff/staff-ui";
import { focusRing } from "@/components/ui/styles";
import { requireRole } from "@/lib/auth";
import { needsAttention, waitingLabel } from "@/lib/staff-panel/attention";
import type { AttentionKind, StaffCounts } from "@/lib/staff-panel/contract";
import { getStaffOverview } from "@/lib/staff-panel/mock";
import { cn } from "@/lib/utils";

const KIND: Record<AttentionKind, string> = { listing: "Anuncio", application: "Solicitud", report: "Reporte" };
const nf = new Intl.NumberFormat("es-MX");
const time = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });

function figures(c: StaffCounts, admin: boolean) {
  return [
    { label: "Por revisar", value: nf.format(c.toReview), href: "/staff/anuncios" },
    { label: "Solicitudes", value: nf.format(c.applications), href: admin ? "/staff/vendedores#solicitudes" : null },
    { label: "Reportes", value: nf.format(c.reports), href: "/staff/comentarios" },
    { label: "Publicados", value: nf.format(c.published), href: null },
    { label: "Nuevos esta semana", value: nf.format(c.newThisWeek), href: null },
    { label: "Usuarios nuevos", value: nf.format(c.newUsers), href: "/staff/usuarios" },
    { label: "Cupo semanal", value: `${c.weeklyCapacity.used}/${c.weeklyCapacity.total}`, href: admin ? "/staff/vendedores" : null },
  ];
}

export default async function StaffPage() {
  const viewer = await requireRole(["staff", "admin"]);
  const admin = viewer.role === "admin";
  const result = await getStaffOverview();
  if (!result.ok) return <StaffHeading eyebrow="Panel" title="Inicio">No pudimos cargar el panel. Intenta de nuevo en unos minutos.</StaffHeading>;
  const { counts, activity } = result.data;
  // Staff no ve solicitudes de vendedor: su revisión es de admin.
  const attention = needsAttention(result.data.attention.filter((item) => admin || item.kind !== "application"));

  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StaffHeading eyebrow="Panel" title="Inicio" />
        <MockNotice />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[1rem] bg-linea sm:grid-cols-3 xl:grid-cols-7">
        {figures(counts, admin).map((f, i, all) => {
          const body = <><dt className="text-nota text-arena">{f.label}</dt><dd className="etiqueta mt-3 text-[1.75rem] leading-none tracking-[-0.02em] text-hueso">{f.value}</dd></>;
          return f.href
            ? <Link key={f.label} href={f.href} className={cn("block bg-carbon p-4 hover:bg-tarjeta", i === all.length - 1 && "max-sm:col-span-2", focusRing)}>{body}</Link>
            : <div key={f.label} className={cn("bg-carbon p-4", i === all.length - 1 && "max-sm:col-span-2")}>{body}</div>;
        })}
      </dl>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <StaffSection title="Requiere atención" aside={<span className="etiqueta text-meta text-tabaco">Más de 48 h</span>}>
          {attention.length ? (
            <ol className="grid gap-2">
              {attention.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className={cn("group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[0.75rem] bg-tarjeta p-3.5 hover:bg-linea", focusRing)}>
                    <span className="etiqueta rounded-full bg-aviso-suave px-2 py-1 text-meta text-aviso">{waitingLabel(item.since)}</span>
                    <span className="min-w-0">
                      <span className="etiqueta block text-meta text-tabaco">{KIND[item.kind]}</span>
                      <span className="block truncate text-nota">{item.title}</span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="size-4 text-arena group-hover:text-hueso" />
                  </Link>
                </li>
              ))}
            </ol>
          ) : <p className="text-nota text-arena">Nada lleva más de 48 horas esperando.</p>}
        </StaffSection>

        <StaffSection title="Actividad reciente">
          <ol className="grid">
            {activity.map((item) => (
              <li key={item.id} className="grid gap-0.5 border-b border-linea py-3 last:border-0">
                <p className="text-nota">
                  <span className="text-arena">{item.actor}</span> {item.action}{" "}
                  {item.href ? <Link href={item.href} className={cn("underline underline-offset-4", focusRing)}>{item.target}</Link> : item.target}
                </p>
                <time dateTime={item.at} className="etiqueta text-meta text-tabaco">{time.format(new Date(item.at))}</time>
              </li>
            ))}
          </ol>
        </StaffSection>
      </div>
    </div>
  );
}
