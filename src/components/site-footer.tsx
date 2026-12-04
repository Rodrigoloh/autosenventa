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

type FooterLink = { href: string; label: string; external?: boolean };

/**
 * Footer: el lockup con la frase y tres grupos en renglones (no columnas). Cada renglón lleva la etiqueta
 * en DM Mono naranja y sus enlaces en una línea con «·». En móvil la etiqueta va encima de sus enlaces.
 * Abajo, Instagram a la izquierda y lo legal a la derecha. El bloque de correo semanal va detrás de un flag.
 */
export function SiteFooter({ sellHref }: { sellHref: string }) {
  const pathname = usePathname();
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  if (!isPublic) return null;
  const groups: Array<{ label: string; links: FooterLink[] }> = [
    { label: "DRVN", links: [{ href: "/nosotros", label: "Nosotros" }, { href: "/autos", label: "Explorar autos" }, { href: "/eventos", label: "Eventos" }] },
    { label: "Vendedores", links: [{ href: sellHref, label: "Vender" }, { href: "/como-publicar", label: "Cómo publicar" }, { href: "/cuenta/anuncios", label: "Mis anuncios" }] },
    {
      label: "Ayuda",
      links: [
        { href: "/preguntas", label: "Preguntas frecuentes" },
        { href: "/seguridad", label: "Seguridad" },
        ...(supportMailto ? [{ href: supportMailto, label: "Contacto", external: true }] : []),
      ],
    },
  ];
  const link = cn("inline-flex min-h-9 items-center text-nota text-arena transition-colors hover:text-hueso", focusRing);
  const small = cn("etiqueta inline-flex min-h-8 items-center text-meta transition-colors sm:min-h-10", focusRing);

  return (
    <footer className="border-t border-linea bg-noche text-hueso">
      <div className="mx-auto max-w-7xl px-5 pt-14 pb-8 lg:px-8 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-16">
          <div>
            <Link href="/" aria-label="DRVN" className={cn("inline-block", focusRing)}>
              <DrvnLockup className="h-20 text-hueso lg:h-28" />
            </Link>
            <p className="acento-serif mt-5 text-[clamp(1.75rem,4vw,2.5rem)] leading-none text-arena">Autos con historia.</p>
            {siteConfig.features.newsletter ? (
              <form className="mt-8 w-full max-w-sm" onSubmit={(event) => event.preventDefault()}>
                <label htmlFor="footer-correo" className="etiqueta text-meta text-tabaco">Recibe la selección de la semana</label>
                <div className="mt-2.5 flex h-11 items-center rounded-full border border-hueso/16 pr-1 pl-4 focus-within:border-hueso/40">
                  <input id="footer-correo" type="email" required autoComplete="email" placeholder="tu@correo.com" className="min-w-0 flex-1 bg-transparent text-nota text-hueso outline-none placeholder:text-tabaco" />
                  <button className={cn("h-9 rounded-full bg-hueso px-4 text-nota font-medium text-noche", focusRing)}>Suscribirme</button>
                </div>
              </form>
            ) : null}
          </div>

          {/* Tres renglones alineados por la etiqueta. */}
          <div className="grid border-t border-linea lg:mt-3">
            {groups.map((group) => (
              <nav key={group.label} aria-label={group.label}
                className="grid gap-1 border-b border-linea py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-center sm:gap-6">
                <h2 className="etiqueta text-meta text-acento">{group.label}</h2>
                <ul className="flex flex-wrap items-center">
                  {group.links.map((item, index) => (
                    <li key={item.label} className="flex items-center">
                      {index ? <span aria-hidden="true" className="etiqueta mx-2.5 text-meta text-tabaco">·</span> : null}
                      {item.external ? <a href={item.href} className={link}>{item.label}</a> : <Link href={item.href} className={link}>{item.label}</Link>}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4">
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
