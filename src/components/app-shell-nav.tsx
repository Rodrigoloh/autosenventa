"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** Navegación lateral: en móvil se desliza en una fila; el destino activo lleva raya naranja. */
export function AppShellNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const current = items.filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Secciones" className="sin-barra -mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:flex-col md:px-0">
      {items.map((item) => {
        const active = item.href === current;
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            className={cn("relative shrink-0 rounded-[0.5rem] px-3 py-2 text-nota whitespace-nowrap transition-colors md:pl-4",
              active ? "bg-tarjeta text-hueso" : "text-arena hover:text-hueso", focusRing)}>
            {active ? <span aria-hidden="true" className="absolute top-1/2 left-0 hidden h-4 w-0.5 -translate-y-1/2 rounded-full bg-acento md:block" /> : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
