"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DrvnLogo } from "@/components/patterns/drvn-logo";
import { focusRing } from "@/components/ui/styles";
import { supportMailto } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const publicPrefixes = ["/autos", "/eventos", "/nosotros", "/u/", "/marcas/", "/categorias/", "/terminos", "/privacidad", "/como-publicar", "/seguridad", "/preguntas", "/guardados"];

type FooterLink = { href: string; label: string; external?: boolean };

/** Footer: logo con «Autos con historia.», tres columnas y una fila con lo legal. */
export function SiteFooter({ sellHref }: { sellHref: string }) {
  const pathname = usePathname();
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  if (!isPublic) return null;
  const groups: Array<{ title: string; links: FooterLink[] }> = [
    { title: "DRVN", links: [{ href: "/nosotros", label: "Nosotros" }, { href: "/autos", label: "Explorar autos" }, { href: "/eventos", label: "Eventos" }] },
    { title: "Vendedores", links: [{ href: sellHref, label: "Vende tu auto" }, { href: "/cuenta/anuncios", label: "Mis anuncios" }, { href: "/como-publicar", label: "Cómo publicar" }] },
    {
      title: "Ayuda",
      links: [
        { href: "/preguntas", label: "Preguntas frecuentes" },
        { href: "/seguridad", label: "Seguridad" },
        ...(supportMailto ? [{ href: supportMailto, label: "Contacto", external: true }] : []),
      ],
    },
  ];
  const link = cn("inline-flex min-h-10 items-center text-nota text-arena transition-colors hover:text-hueso", focusRing);

  return (
    <footer className="border-t border-linea bg-noche text-hueso">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" aria-label="DRVN" className={cn("inline-flex min-h-11 items-center", focusRing)}><DrvnLogo /></Link>
            <p className="acento-serif mt-3 text-titulo-xs text-arena">Autos con historia.</p>
          </div>
          {groups.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className="etiqueta text-meta text-tabaco">{group.title}</h2>
              <ul className="mt-3">
                {group.links.map((item) => (
                  <li key={item.label}>{item.external ? <a href={item.href} className={link}>{item.label}</a> : <Link href={item.href} className={link}>{item.label}</Link>}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-linea pt-6">
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6">
            <Link href="/terminos" className={link}>Términos</Link>
            <Link href="/privacidad" className={link}>Privacidad</Link>
          </nav>
          <p className="etiqueta text-meta text-tabaco sm:ml-auto">© {new Date().getFullYear()} DRVN</p>
        </div>
      </div>
    </footer>
  );
}
