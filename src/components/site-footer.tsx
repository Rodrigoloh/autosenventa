"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DrvnIcon } from "@/components/patterns/drvn-logo";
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
 * Footer como base de la página: fondo propio (#1F1D1A) con un panel redondeado al ancho del contenido.
 * Izquierda: placa, frase, línea de marca e Instagram. Derecha: tres columnas (DRVN, Vendedores, Ayuda).
 * Abajo del panel, «DRVN» gigante en DM Mono, casi transparente y recortado por el borde: decorativo.
 * El correo semanal va detrás de un flag, dentro del panel, arriba de la línea divisoria.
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

  return (
    <footer className="overflow-hidden bg-tarjeta text-hueso max-lg:-mb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {/* Móvil: el footer se extiende bajo el espacio de la barra flotante; ahí solo queda la palabra decorativa. */}
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-5 lg:px-8 lg:pt-16">
        <div className="rounded-[24px] border border-hueso/8 px-6 pt-8 pb-6 sm:px-8 lg:px-12 lg:pt-12 lg:pb-8">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
            <div>
              <Link href="/" aria-label="DRVN" className={cn("inline-block", focusRing)}><DrvnIcon className="h-14 text-hueso" /></Link>
              <p className="acento-serif mt-5 text-titulo-xs leading-tight text-hueso">Autos con historia.</p>
              <p className="mt-2 max-w-xs text-nota text-arena">Un mercado curado de autos interesantes en México.</p>
              <a href={`https://www.instagram.com/${siteConfig.instagram}/`} target="_blank" rel="noopener noreferrer"
                className={cn("mt-6 grid size-10 place-items-center rounded-full border border-hueso/14 text-arena transition-colors hover:border-hueso/40 hover:text-hueso", focusRing)}>
                <InstagramIcon className="size-[1.125rem]" /><span className="sr-only">DRVN en Instagram (@{siteConfig.instagram})</span>
              </a>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
              {groups.map((group) => (
                <nav key={group.label} aria-label={group.label}>
                  <h2 className="etiqueta text-meta text-acento">{group.label}</h2>
                  <ul className="mt-3">
                    {group.links.map((item) => (
                      <li key={item.label}>{item.external ? <a href={item.href} className={link}>{item.label}</a> : <Link href={item.href} className={link}>{item.label}</Link>}</li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          {siteConfig.features.newsletter ? (
            <form className="mt-10 w-full max-w-sm" onSubmit={(event) => event.preventDefault()}>
              <label htmlFor="footer-correo" className="etiqueta text-meta text-tabaco">Recibe la selección de la semana</label>
              <div className="mt-2.5 flex h-11 items-center rounded-full border border-hueso/16 pr-1 pl-4 focus-within:border-hueso/40">
                <input id="footer-correo" type="email" required autoComplete="email" placeholder="tu@correo.com" className="min-w-0 flex-1 bg-transparent text-nota text-hueso outline-none placeholder:text-tabaco" />
                <button className={cn("h-9 rounded-full bg-hueso px-4 text-nota font-medium text-noche", focusRing)}>Suscribirme</button>
              </div>
            </form>
          ) : null}

          <div className="mt-10 flex flex-col gap-2 border-t border-hueso/8 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="etiqueta text-meta text-tabaco">© {new Date().getFullYear()} DRVN</p>
            <p className="flex items-center text-tabaco">
              <Link href="/terminos" className={cn(link, "text-tabaco")}>Términos</Link>
              <span aria-hidden="true" className="mx-2.5">·</span>
              <Link href="/privacidad" className={cn(link, "text-tabaco")}>Privacidad</Link>
            </p>
          </div>
        </div>
      </div>
      {/* Palabra gigante recortada por abajo. En móvil queda arriba del espacio de la barra flotante. */}
      <div aria-hidden="true" className="pointer-events-none mx-auto mt-6 h-[0.62em] max-w-7xl overflow-hidden px-4 text-center font-mono text-[25vw] leading-[0.9] font-medium tracking-[0.04em] text-hueso/[0.035] select-none sm:px-5 lg:px-8 xl:text-[19rem] max-lg:mb-[calc(6.5rem+env(safe-area-inset-bottom))]">DRVN</div>
    </footer>
  );
}
