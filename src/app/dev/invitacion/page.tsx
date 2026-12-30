import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InfoBlock, InfoPage } from "@/components/info/info-page";
import { InviteLanding, InviteWelcome, type LandingProps } from "@/components/invitacion/landing";
import { Placa } from "@/components/invitacion/placa";
import { InviteList, NewInviteForm, type InviteRow } from "@/components/invitacion/staff";
import { ApplicationForm } from "@/components/seller-access/forms";
import { StaffHeading } from "@/components/staff/staff-ui";
import { buttonVariants } from "@/components/ui/button-variants";
import { isDevUiEnabled } from "@/lib/dev-ui";
import { kindWithNumber } from "@/lib/invitacion";

// Propuesta de invitaciones con datos falsos (paso 1). Nada aquí llama al backend.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Propuesta · Invitaciones", robots: { index: false, follow: false } };

const EXPIRA = "2027-01-13T18:00:00.000Z";
const SAMPLE = { href: "#", image: null as string | null, brand: "BMW", model: "Serie 3 Coupé", year: 2008, price: "$285,000", city: "Guadalajara" };
const base: LandingProps = { state: "valida", kind: "vendedor_fundador", number: 7, car: "Porsche 924", expiresAt: EXPIRA, sample: SAMPLE, contact: "hola@drvn.mx" };

const VISTAS: Record<string, (foto: string | null) => React.ReactNode> = {
  "vf-valida": (foto) => <InviteLanding {...base} sample={{ ...SAMPLE, image: foto }} />,
  "vf-sin-auto": () => <InviteLanding {...base} car={null} sample={null} />,
  "vf-vencida": () => <InviteLanding {...base} state="vencida" />,
  "vf-usada-dueno": () => <InviteLanding {...base} state="usada_dueno" />,
  "vf-usada": () => <InviteLanding {...base} state="usada" />,
  "vf-invalida": () => <InviteLanding {...base} state="invalida" />,
  "ef-valida": () => <InviteLanding {...base} kind="equipo_fundador" number={2} car={null} sample={null} />,
  "v-valida": (foto) => <InviteLanding {...base} kind="vendedor" number={null} car="BMW E30 touring" sample={{ ...SAMPLE, image: foto }} />,
  "bienvenida-vf": () => <InviteWelcome kind="vendedor_fundador" number={7} />,
  "bienvenida-ef": () => <InviteWelcome kind="equipo_fundador" number={2} />,
  "staff-nueva": () => (
    <StaffShell title="Nueva invitación">
      <NewInviteForm superadmin origin="https://drvn.cobalto.blue" nextNumber={{ vendedor_fundador: 8, equipo_fundador: 3, vendedor: null }}
        initial={{ kind: "vendedor_fundador", name: "Andrés", car: "Porsche 924", messenger: "m.me/andres.r", phone: "+52 33 1234 5678", created: true }} />
    </StaffShell>
  ),
  "staff-lista": () => <StaffShell title="Invitaciones"><InviteList rows={ROWS} /></StaffShell>,
  vender: () => (
    <InfoPage eyebrow="Vender" title="Por ahora publicamos por invitación."
      intro={<p>Estamos abriendo DRVN poco a poco. Cuéntanos de tu auto: si encaja, te mandamos una invitación. — Equipo DRVN</p>}>
      <InfoBlock id="postula" title="Postula tu auto"><ApplicationForm /></InfoBlock>
    </InfoPage>
  ),
  perfil: () => (
    <main className="public-shell mx-auto grid w-full max-w-3xl flex-1 gap-12 px-5 py-12">
      <section aria-label="Perfil público" className="flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-full bg-grafito font-mono text-guia">AR</span>
        <div>
          <p className="titulo text-titulo-xs">Andrés Ruiz</p>
          <p className="text-nota text-arena">@andres.r · Guadalajara</p>
          <Placa text={kindWithNumber("vendedor_fundador", 7)} size="chip" className="mt-2" />
        </div>
      </section>
      <section aria-label="Vendedor en la ficha" className="flex flex-col gap-3 rounded-[0.875rem] border border-linea bg-carbon p-5">
        <p className="etiqueta text-meta text-tabaco">En la ficha del anuncio</p>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-grafito font-mono text-nota">AR</span>
          <div>
            <p className="text-cuerpo">Andrés Ruiz</p>
            <Placa text={kindWithNumber("vendedor_fundador", 7)} size="chip" />
          </div>
        </div>
      </section>
      <section aria-label="Equipo" className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-grafito font-mono text-nota">MC</span>
        <div><p className="text-cuerpo">Mariana Castro</p><Placa text={kindWithNumber("equipo_fundador", 2)} size="chip" /></div>
      </section>
    </main>
  ),
};

const ROWS: InviteRow[] = [
  { id: "1", kind: "vendedor_fundador", number: 8, name: "Andrés", car: "Porsche 924", status: "enviada", sentAt: "2026-12-30T17:00:00Z", updatedAt: "2026-12-30T17:00:00Z", expiresAt: EXPIRA },
  { id: "2", kind: "vendedor_fundador", number: 7, name: "Lucía", car: "Datsun 240Z", status: "abierta", sentAt: "2026-12-28T17:00:00Z", updatedAt: "2026-12-29T02:10:00Z", expiresAt: "2027-01-11T18:00:00Z" },
  { id: "3", kind: "equipo_fundador", number: 2, name: "Mariana", car: null, status: "aceptada", sentAt: "2026-12-20T17:00:00Z", updatedAt: "2026-12-21T15:00:00Z", expiresAt: "2027-01-03T18:00:00Z" },
  { id: "4", kind: "vendedor_fundador", number: 6, name: "Jorge", car: "BMW E30 325i", status: "vencida", sentAt: "2026-12-01T17:00:00Z", updatedAt: "2026-12-15T18:00:00Z", expiresAt: "2026-12-15T18:00:00Z" },
  { id: "5", kind: "vendedor", number: null, name: "Pablo", car: "VW Caribe GTI", status: "revocada", sentAt: "2026-12-10T17:00:00Z", updatedAt: "2026-12-12T17:00:00Z", expiresAt: "2026-12-24T18:00:00Z" },
];

function StaffShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-5 py-10 lg:px-8">
      <StaffHeading eyebrow="Admin · Programa de vendedores" title={title} />
      {children}
    </main>
  );
}

export default async function InvitationProposal({ searchParams }: { searchParams: Promise<{ vista?: string; foto?: string }> }) {
  if (!isDevUiEnabled()) notFound();
  const params = await searchParams;
  const vista = params.vista;
  // Foto del anuncio de ejemplo solo para las capturas (no se guarda en el repo).
  const foto = params.foto?.startsWith("https://") ? params.foto : null;
  const render = vista ? VISTAS[vista] : null;
  if (render) return render(foto);
  return (
    <main className="mx-auto grid max-w-3xl flex-1 gap-3 px-5 py-12">
      <h1 className="titulo text-titulo-s">Propuesta · Invitaciones</h1>
      {Object.keys(VISTAS).map((key) => <Link key={key} href={`?vista=${key}`} className={buttonVariants({ variant: "ghost" })}>{key}</Link>)}
    </main>
  );
}
