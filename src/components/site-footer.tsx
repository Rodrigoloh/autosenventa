"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DrvnLogo } from "@/components/patterns/drvn-logo";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

const publicPrefixes = ["/autos", "/eventos", "/nosotros", "/u/", "/marcas/", "/categorias/", "/terminos", "/privacidad", "/como-publicar", "/seguridad", "/preguntas", "/guardados"];

/** Footer V5: logo, frase de marca y una línea de enlaces. */
export function SiteFooter({ sellHref }: { sellHref: string }) {
  const pathname = usePathname();
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  if (!isPublic) return null;
  const links = [
    { href: "/autos", label: "Explorar" },
    { href: sellHref, label: "Publicar" },
    { href: "/como-publicar", label: "Cómo publicar" },
    { href: "/seguridad", label: "Seguridad" },
    { href: "/preguntas", label: "Preguntas" },
    { href: "/nosotros", label: "Nosotros" },
    { href: "/terminos", label: "Términos" },
    { href: "/privacidad", label: "Privacidad" },
  ];

  return (
    <footer className="border-t border-linea bg-noche text-hueso">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-14">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link href="/" aria-label="DRVN" className={cn("inline-flex min-h-11 items-center", focusRing)}><DrvnLogo /></Link>
            <p className="acento-serif mt-3 text-titulo-xs text-arena">Autos con historia. Hecho en Monterrey.</p>
          </div>
          <nav aria-label="Pie de página">
            <ul className="grid grid-cols-2 gap-x-8 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-6">
              {links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className={cn("inline-flex min-h-11 items-center text-nota text-arena hover:text-hueso", focusRing)}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="etiqueta mt-10 border-t border-linea pt-6 text-meta text-tabaco">© {new Date().getFullYear()} DRVN</p>
      </div>
    </footer>
  );
}
