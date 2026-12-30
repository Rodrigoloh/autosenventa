import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, CircleDollarSign, Link2, MessagesSquare, Users } from "lucide-react";
import { DrvnIcon, DrvnLogo } from "@/components/patterns/drvn-logo";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import { cn } from "@/lib/utils";
import { formatInviteDate, plateText, typeWithNumber, type InviteCard, type InviteLandingState, type InviteType } from "@/lib/invitacion";
import { Placa } from "./placa";
import { RequestNewInvite } from "./request-new-invite";

export type LandingProps = {
  state: InviteLandingState;
  type: InviteType;
  number: number | null;
  /** «Porsche 924»; sin auto, el hero dice «Tu auto». */
  car: string | null;
  expiresAt: string | null;
  /** Anuncio de ejemplo (BR-36, nunca un Tst); sin él, la sección no aparece. */
  sample: InviteCard | null;
  /** Aceptar: con sesión, a la bienvenida (canje); sin sesión, al registro con regreso. */
  acceptHref: string;
  code: string;
};

const REASONS = [
  { icon: CircleDollarSign, text: "Publicar es gratis" },
  { icon: BadgeCheck, text: "Cada auto se revisa antes de salir" },
  { icon: Link2, text: "Tu anuncio de Facebook puede seguir activo" },
];
const TEAM = [
  { icon: BadgeCheck, text: "Revisar los anuncios antes de que salgan" },
  { icon: MessagesSquare, text: "Moderar los comentarios" },
  { icon: Users, text: "Decidir con nosotros qué entra" },
];
const STEPS_SELLER = ["Aceptas", "Nos cuentas de tu auto", "Lo revisamos y lo publicamos"];
const STEPS_TEAM = ["Aceptas", "Te damos acceso al panel", "Revisas anuncios y cuidas la conversación"];
/** Ritmo vertical de la home: 64 px móvil, 96 px escritorio. */
const RITMO = "mt-16 lg:mt-24";

/** Página de enfoque: sin header, footer ni barra inferior del sitio (data-sin-cromo); solo el logo. */
function FocusShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main data-sin-cromo data-fondo="noche" className={cn("min-w-0 flex-1 bg-noche text-hueso", className)}>
      <div className="mx-auto flex h-16 max-w-6xl items-center px-5 lg:h-20 lg:px-8">
        <Link href="/" aria-label="DRVN" className={cn("-my-2 inline-flex min-h-11 items-center", focusRing)}><DrvnLogo /></Link>
      </div>
      {children}
    </main>
  );
}

/**
 * Landing /invitacion/[codigo] (noindex). Móvil primero: una columna con el botón fijo abajo;
 * desde lg, texto a la izquierda y la placa grande a la derecha.
 */
export function InviteLanding(props: LandingProps) {
  if (props.state !== "valida") return <InviteStateScreen {...props} />;
  const { type, number, car, expiresAt, sample, acceptHref } = props;
  const plate = plateText(type, number);
  const team = type === "staff_founder";
  const title = team ? <>Te invitamos al <span className="text-acento">equipo fundador</span> de DRVN.</>
    : <>{car ? `Tu ${car}` : "Tu auto"} merece algo mejor que <span className="text-acento">un post.</span></>;
  const subtitle = team ? "Somos pocos y cada anuncio pasa por nuestras manos. Queremos que las tuyas sean de las primeras."
    : "Elegimos a los primeros vendedores de DRVN uno por uno. Esta invitación es tuya.";

  return (
    <FocusShell className="pb-28 lg:pb-24">
      <section data-invitacion={type} className="mx-auto grid max-w-6xl gap-16 px-5 pt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:px-8 lg:pt-12">
        <div>
          <p className="font-mono text-meta tracking-[0.14em] text-arena uppercase">Invitación · <span className="text-acento">{typeWithNumber(type, number)}</span></p>
          <h1 className="titulo mt-6 text-[clamp(2.5rem,11vw,4.5rem)] leading-[0.95] tracking-[-0.05em] text-balance">{title}</h1>
          <p className="mt-5 max-w-xl text-guia text-arena">{subtitle}</p>
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-noche/92 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] vidrio lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0">
            <Link href={acceptHref} className={cn(buttonVariants({ variant: "primary" }), "w-full lg:w-auto lg:px-8")}>Aceptar invitación</Link>
          </div>
        </div>
        {plate ? <div className="grid place-items-center lg:justify-end"><Placa text={plate} /></div> : null}
      </section>

      {!team && sample ? (
        <section aria-labelledby="ejemplo" className={cn("mx-auto max-w-6xl px-5 lg:px-8", RITMO)}>
          <h2 id="ejemplo" className="antetitulo text-arena">Así se ve un anuncio en DRVN</h2>
          <Link href={`/autos/${sample.id}`} data-ejemplo={sample.id} className={cn("mt-4 grid overflow-hidden rounded-[0.875rem] border border-linea bg-carbon sm:max-w-md", focusRing)}>
            <div className="relative aspect-[4/3] bg-grafito">
              {sample.cover ? <Image src={sample.cover.url} alt="" fill unoptimized sizes="28rem" className="object-cover" /> : null}
            </div>
            <div className="flex items-end justify-between gap-4 p-4">
              <p className="titulo min-w-0 text-titulo-xs text-balance">{sample.title}</p>
              <div className="shrink-0 text-right">
                {sample.priceMxn ? <p className="precio text-nombre">{formatMxn(sample.priceMxn)}</p> : null}
                {sample.city ? <p className="etiqueta text-meta text-tabaco">{sample.city}</p> : null}
              </div>
            </div>
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="razones" className={cn("mx-auto max-w-6xl px-5 lg:px-8", RITMO)}>
        <h2 id="razones" className="antetitulo text-arena">{team ? "Lo que harías" : "Por qué DRVN"}</h2>
        <ul className="mt-4 divide-y divide-linea border-y border-linea lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {(team ? TEAM : REASONS).map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-4 py-4 lg:px-5 lg:first:pl-0">
              <Icon aria-hidden="true" className="size-5 shrink-0 stroke-[1.5] text-acento" />
              <span className="text-cuerpo text-hueso">{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="sigue" className={cn("mx-auto max-w-6xl px-5 lg:px-8", RITMO)}>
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

      <footer className={cn("mx-auto max-w-6xl border-t border-linea px-5 pt-6 lg:px-8", RITMO)}>
        <p className="text-nota text-tabaco">{expiresAt ? `Esta invitación vence el ${formatInviteDate(expiresAt)} · ` : ""}Equipo DRVN</p>
      </footer>
    </FocusShell>
  );
}

function StateShell({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children: ReactNode }) {
  return (
    <FocusShell>
      <div className="grid place-items-center px-5 py-16 lg:py-24">
        <div className="max-w-lg text-center">
          <p className="font-mono text-meta tracking-[0.14em] text-arena uppercase">{eyebrow}</p>
          <h1 className="titulo mt-4 text-[clamp(2rem,8vw,3rem)] leading-[1] tracking-[-0.04em] text-balance">{title}</h1>
          <div className="mt-8 grid justify-items-center gap-3">{children}</div>
        </div>
      </div>
    </FocusShell>
  );
}

/** Vencida · ya usada (dueño con sesión / otra persona) · inválida. */
export function InviteStateScreen({ state, type, number, code }: LandingProps) {
  if (state === "vencida") return (
    <StateShell eyebrow="Invitación vencida" title="Esta invitación venció.">
      <p className="text-guia text-arena">Pídenos otra y te la mandamos.</p>
      <RequestNewInvite code={code} />
    </StateShell>
  );
  if (state === "usada_dueno") return (
    <StateShell eyebrow="Invitación aceptada" title={<>Ya eres <span className="text-acento">{typeWithNumber(type, number).replace(/^\w/, (c) => c.toLowerCase())}</span>.</>}>
      <Link href={type === "staff_founder" ? "/staff" : "/cuenta/anuncios/nuevo"} className={buttonVariants({ variant: "primary" })}>
        {type === "staff_founder" ? "Ir al panel" : "Publicar mi auto"} <ArrowRight aria-hidden="true" />
      </Link>
    </StateShell>
  );
  if (state === "usada") return (
    <StateShell eyebrow="Invitación" title="Esta invitación ya se usó.">
      <p className="text-guia text-arena">Si crees que es un error, cuéntanos de tu auto.</p>
      <Link href="/vender" className={buttonVariants()}>Postula tu auto</Link>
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
export function InviteWelcome({ type, number }: { type: InviteType; number: number | null }) {
  const plate = plateText(type, number);
  const team = type === "staff_founder";
  const n = number ? <span className="text-acento">No. {String(number).padStart(2, "0")}</span> : null;
  const title = team ? <>Bienvenido al equipo fundador{n ? <>, {n}</> : null}.</>
    : type === "seller_founder" && n ? <>Bienvenido, vendedor fundador {n}.</> : "Bienvenido a DRVN.";
  return (
    <FocusShell>
      <div className="grid place-items-center px-5 py-16 lg:py-24">
        <div className="grid max-w-xl justify-items-center gap-8 text-center">
          {plate ? <Placa text={plate} /> : <DrvnIcon className="h-16 text-hueso" />}
          <h1 className="titulo text-[clamp(2.25rem,9vw,3.5rem)] leading-[1] tracking-[-0.05em] text-balance">{title}</h1>
          <p className="text-guia text-arena">{team ? "Ya tienes acceso al panel. Empieza por la cola de revisión." : "Cuéntanos de tu auto: lo revisamos y lo publicamos."}</p>
          <Link href={team ? "/staff" : "/cuenta/anuncios/nuevo"} className={cn(buttonVariants({ variant: "primary" }), "w-full sm:w-auto sm:px-8")}>
            {team ? "Ir al panel" : "Publicar mi auto"} <ArrowRight aria-hidden="true" />
          </Link>
          <p className="text-nota text-tabaco">Equipo DRVN</p>
        </div>
      </div>
    </FocusShell>
  );
}

/** Canje fallido en la bienvenida (vencida, ya usada por otra cuenta, pendiente…). */
export function InviteRedeemError({ message }: { message: string }) {
  return (
    <StateShell eyebrow="Invitación" title="No pudimos aceptar la invitación.">
      <p className="text-guia text-arena">{message}</p>
      <Link href="/" className={buttonVariants()}>Ir a DRVN</Link>
    </StateShell>
  );
}
