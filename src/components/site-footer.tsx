"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DrvnLockup } from "@/components/patterns/drvn-logo";
import { focusRing } from "@/components/ui/styles";
import { siteConfig, supportMailto } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const publicPrefixes = ["/autos", "/eventos", "/nosotros", "/u/", "/marcas/", "/categorias/", "/terminos", "/privacidad", "/como-publicar", "/seguridad", "/preguntas", "/guardados"];

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Footer de marca, no directorio: el lockup grande con la frase, una línea de enlaces en DM Mono y,
 * abajo, Instagram a la izquierda y lo legal a la derecha. El bloque de correo semanal va detrás de un flag.
 */
export function SiteFooter({ sellHref }: { sellHref: string }) {
  const pathname = usePathname();
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  if (!isPublic) return null;
  const links = [
    { href: "/autos", label: "Explorar" },
    { href: sellHref, label: "Vender" },
    { href: "/como-publicar", label: "Cómo publicar" },
    { href: "/seguridad", label: "Seguridad" },
    { href: "/preguntas", label: "Preguntas" },
    { href: "/nosotros", label: "Nosotros" },
    { href: "/eventos", label: "Eventos" },
    ...(supportMailto ? [{ href: supportMailto, label: "Contacto", external: true }] : []),
  ];
  const small = cn("etiqueta inline-flex min-h-8 items-center text-meta transition-colors sm:min-h-10", focusRing);

  return (
    <footer className="border-t border-linea bg-noche text-hueso">
      <div className="mx-auto max-w-7xl px-5 pt-14 pb-8 lg:px-8 lg:pt-20">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link href="/" aria-label="DRVN" className={cn("inline-block", focusRing)}>
              <DrvnLockup className="h-20 text-hueso lg:h-28" />
            </Link>
            <p className="acento-serif mt-5 text-[clamp(1.75rem,4vw,2.5rem)] leading-none text-arena">Autos con historia.</p>
          </div>
          {siteConfig.features.newsletter ? (
            <form className="w-full max-w-sm" onSubmit={(event) => event.preventDefault()}>
              <label htmlFor="footer-correo" className="etiqueta text-meta text-tabaco">Recibe la selección de la semana</label>
              <div className="mt-2.5 flex h-11 items-center rounded-full border border-hueso/16 pr-1 pl-4 focus-within:border-hueso/40">
                <input id="footer-correo" type="email" required autoComplete="email" placeholder="tu@correo.com" className="min-w-0 flex-1 bg-transparent text-nota text-hueso outline-none placeholder:text-tabaco" />
                <button className={cn("h-9 rounded-full bg-hueso px-4 text-nota font-medium text-noche", focusRing)}>Suscribirme</button>
              </div>
            </form>
          ) : null}
        </div>

        <nav aria-label="Pie de página" className="mt-12 border-y border-linea py-4">
          <ul className="flex flex-wrap items-center gap-x-5 sm:gap-x-0">
            {links.map((item, index) => (
              <li key={item.label} className="flex items-center">
                {index ? <span aria-hidden="true" className="etiqueta mx-3 hidden text-meta text-tabaco sm:inline">·</span> : null}
                {"external" in item
                  ? <a href={item.href} className={cn(small, "text-arena hover:text-hueso")}>{item.label}</a>
                  : <Link href={item.href} className={cn(small, "text-arena hover:text-hueso")}>{item.label}</Link>}
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <a href={`https://www.instagram.com/${siteConfig.instagram}/`} target="_blank" rel="noopener noreferrer"
            className={cn("grid size-10 place-items-center rounded-full border border-hueso/14 text-arena transition-colors hover:border-hueso/40 hover:text-hueso", focusRing)}>
            <InstagramIcon className="size-[1.125rem]" /><span className="sr-only">DRVN en Instagram (@{siteConfig.instagram})</span>
          </a>
          <p className="flex flex-wrap items-center text-tabaco">
            <Link href="/terminos" className={cn(small, "hover:text-hueso")}>Términos</Link>
            <span aria-hidden="true" className="etiqueta mx-3 text-meta">·</span>
            <Link href="/privacidad" className={cn(small, "hover:text-hueso")}>Privacidad</Link>
            <span aria-hidden="true" className="etiqueta mx-3 text-meta">·</span>
            <span className="etiqueta text-meta">© {new Date().getFullYear()} DRVN</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
