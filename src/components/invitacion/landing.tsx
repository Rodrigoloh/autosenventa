import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, CircleDollarSign, Link2, MessagesSquare, Users } from "lucide-react";
import { DrvnIcon } from "@/components/patterns/drvn-logo";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { formatInviteDate, kindWithNumber, plateText, type InviteKind, type InviteLandingState } from "@/lib/invitacion";
import { Placa } from "./placa";

export type LandingSample = { href: string; image: string | null; brand: string; model: string; year: number; price: string; city: string };
export type LandingProps = {
  state: InviteLandingState;
  kind: InviteKind;
  number: number | null;
  /** «Porsche 924»; sin auto, el hero dice «Tu auto». */
  car: string | null;
  expiresAt: string;
  /** Anuncio de ejemplo real; sin él, la sección no aparece. */
  sample: LandingSample | null;
  contact: string;
};

const REASONS = [
  { icon: CircleDollarSign, text: "Publicar es gratis" },
  { icon: BadgeCheck, text: "Cada auto se revisa antes de salir" },
  { icon: Link2, text: "Tu anuncio de Facebook puede seguir activo" },
];
const STEPS_SELLER = ["Aceptas", "Nos cuentas de tu auto", "Lo revisamos y lo publicamos"];
const STEPS_TEAM = ["Aceptas", "Te damos acceso al panel", "Revisas anuncios y cuidas la conversación"];

/**
 * Landing /invitacion/[codigo] (noindex). Móvil primero: una columna con el botón fijo abajo;
 * desde lg, texto a la izquierda y la placa grande a la derecha.
 */
export function InviteLanding(props: LandingProps) {
  if (props.state !== "valida") return <InviteStateScreen {...props} />;
  const { kind, number, car, expiresAt, sample } = props;
  const plate = plateText(kind, number);
  const team = kind === "equipo_fundador";
  const title = team ? "Te invitamos al equipo fundador de DRVN."
    : car ? <>Tu {car} merece algo mejor que <span className="acento-serif text-acento">un post.</span></>
    : <>Tu auto merece algo mejor que <span className="acento-serif text-acento">un post.</span></>;
  const subtitle = team ? "Somos pocos y cada anuncio pasa por nuestras manos. Queremos que las tuyas sean de las primeras."
    : "Elegimos a los primeros vendedores de DRVN uno por uno. Esta invitación es tuya.";

  return (
    <main data-invitacion={kind} className="public-shell flex-1 pb-28 lg:pb-16">
      <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-16 lg:px-8 lg:pt-16">
        <div>
          <div className="flex items-center gap-3">
            <DrvnIcon className="h-9 shrink-0 text-hueso" />
            <p className="font-mono text-meta tracking-[0.14em] text-arena uppercase">Invitación · <span className="text-acento">{kindWithNumber(kind, number)}</span></p>
          </div>
          <h1 className="titulo mt-6 text-[clamp(2.5rem,11vw,4.5rem)] leading-[0.95] tracking-[-0.05em] text-balance">{title}</h1>
          <p className="mt-5 max-w-xl text-guia text-arena">{subtitle}</p>
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-noche/92 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] vidrio lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0">
            <button type="button" className={cn(buttonVariants({ variant: "primary" }), "w-full lg:w-auto lg:px-8")}>Aceptar invitación</button>
          </div>
        </div>
        {plate ? <div className="grid place-items-center lg:justify-end"><Placa text={plate} /></div> : null}
      </section>

      {!team && sample ? (
        <section aria-labelledby="ejemplo" className="mx-auto mt-16 max-w-6xl px-5 lg:px-8">
          <h2 id="ejemplo" className="antetitulo text-arena">Así se ve un anuncio en DRVN</h2>
          <Link href={sample.href} className="mt-4 grid overflow-hidden rounded-[0.875rem] border border-linea bg-carbon sm:max-w-md">
            <div className="relative aspect-[4/3] bg-grafito">
              {sample.image ? <Image src={sample.image} alt="" fill unoptimized sizes="28rem" className="object-cover" /> : null}
            </div>
            <div className="flex items-end justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="text-nota text-acento">{sample.brand}</p>
                <p className="titulo text-titulo-xs">{sample.model} <span className="acento-serif text-arena">{sample.year}</span></p>
              </div>
              <div className="text-right">
                <p className="precio text-nombre">{sample.price}</p>
                <p className="etiqueta text-meta text-tabaco">{sample.city}</p>
              </div>
            </div>
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="razones" className="mx-auto mt-16 max-w-6xl px-5 lg:px-8">
        <h2 id="razones" className="antetitulo text-arena">{team ? "Lo que harías" : "Por qué DRVN"}</h2>
        <ul className="mt-4 divide-y divide-linea border-y border-linea lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {(team ? [
            { icon: BadgeCheck, text: "Revisar anuncios antes de que salgan" },
            { icon: MessagesSquare, text: "Moderar los comentarios" },
            { icon: Users, text: "Decidir con nosotros qué entra" },
          ] : REASONS).map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-4 py-4 lg:px-5 lg:first:pl-0">
              <Icon aria-hidden="true" className="size-5 shrink-0 stroke-[1.5] text-acento" />
              <span className="text-cuerpo text-hueso">{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="sigue" className="mx-auto mt-16 max-w-6xl px-5 lg:px-8">
        <h2 id="sigue" className="antetitulo text-arena">Cómo sigue</h2>
        <ol className="mt-4 grid gap-6 lg:grid-cols-3">
          {(team ? STEPS_TEAM : STEPS_SELLER).map((step, index) => (
            <li key={step} className="flex gap-4">
              <span className="font-mono text-nota text-acento">0{index + 1}</span>
              <span className="text-cuerpo">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mx-auto mt-16 max-w-6xl border-t border-linea px-5 pt-6 lg:px-8">
        <p className="text-nota text-tabaco">Esta invitación vence el {formatInviteDate(expiresAt)} · Equipo DRVN</p>
      </footer>
    </main>
  );
}

function StateShell({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children: ReactNode }) {
  return (
    <main className="public-shell grid flex-1 place-items-center px-5 py-20">
      <div className="max-w-lg text-center">
        <DrvnIcon className="mx-auto h-12 text-hueso" />
        <p className="antetitulo mt-6 text-arena">{eyebrow}</p>
        <h1 className="titulo mt-3 text-[clamp(2rem,8vw,3rem)] leading-[1] tracking-[-0.04em] text-balance">{title}</h1>
        <div className="mt-8 grid justify-items-center gap-3">{children}</div>
      </div>
    </main>
  );
}

/** Vencida · ya usada (dueño con sesión / otra persona) · inválida. */
export function InviteStateScreen({ state, kind, number, contact }: LandingProps) {
  if (state === "vencida") return (
    <StateShell eyebrow="Invitación vencida" title="Esta invitación venció.">
      <p className="text-guia text-arena">Escríbenos y te mandamos otra.</p>
      <a href={`mailto:${contact}`} className={buttonVariants({ variant: "primary" })}>Escribir a {contact}</a>
    </StateShell>
  );
  if (state === "usada_dueno") return (
    <StateShell eyebrow="Invitación aceptada" title={<>Ya eres <span className="text-acento">{kindWithNumber(kind, number).replace(/^\w/, (c) => c.toLowerCase())}</span>.</>}>
      <Link href={kind === "equipo_fundador" ? "/staff" : "/vender"} className={buttonVariants({ variant: "primary" })}>
        {kind === "equipo_fundador" ? "Ir al panel" : "Publicar mi auto"} <ArrowRight aria-hidden="true" />
      </Link>
    </StateShell>
  );
  if (state === "usada") return (
    <StateShell eyebrow="Invitación" title="Esta invitación ya se usó.">
      <p className="text-guia text-arena">Si crees que es un error, escríbenos a {contact}.</p>
      <Link href="/" className={buttonVariants()}>Ir a DRVN</Link>
    </StateShell>
  );
  return (
    <StateShell eyebrow="Invitación" title="No encontramos esta invitación.">
      <p className="text-guia text-arena">Revisa el link o cuéntanos de tu auto.</p>
      <Link href="/vender" className={buttonVariants({ variant: "primary" })}>Postula tu auto</Link>
    </StateShell>
  );
}

/** Después de canjear. */
export function InviteWelcome({ kind, number }: { kind: InviteKind; number: number | null }) {
  const plate = plateText(kind, number);
  const team = kind === "equipo_fundador";
  const who = team ? <>al equipo fundador{number ? <>, <span className="text-acento">No. {String(number).padStart(2, "0")}</span></> : null}</>
    : kind === "vendedor_fundador" && number ? <>vendedor fundador <span className="text-acento">No. {String(number).padStart(2, "0")}</span></> : null;
  return (
    <main className="public-shell grid flex-1 place-items-center px-5 py-16">
      <div className="grid max-w-xl justify-items-center gap-8 text-center">
        {plate ? <Placa text={plate} /> : <DrvnIcon className="h-16 text-hueso" />}
        <h1 className="titulo text-[clamp(2.25rem,9vw,3.5rem)] leading-[1] tracking-[-0.05em] text-balance">{who ? <>Bienvenido, {who}.</> : "Bienvenido a DRVN."}</h1>
        <p className="text-guia text-arena">{team ? "Ya tienes acceso al panel. Empieza por la cola de revisión." : "Cuéntanos de tu auto: lo revisamos y lo publicamos."}</p>
        <Link href={team ? "/staff" : "/vender"} className={cn(buttonVariants({ variant: "primary" }), "w-full sm:w-auto sm:px-8")}>
          {team ? "Ir al panel" : "Publicar mi auto"} <ArrowRight aria-hidden="true" />
        </Link>
        <p className="text-nota text-tabaco">Equipo DRVN</p>
      </div>
    </main>
  );
}
