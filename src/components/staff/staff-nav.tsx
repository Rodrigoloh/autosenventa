"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export type StaffNavItem = { href: string; label: string };

/** Navegación lateral en escritorio; en móvil, una fila desplazable bajo el título. */
export function StaffNav({ groups }: { groups: { title: string; items: StaffNavItem[] }[] }) {
  const pathname = usePathname();
  const current = (href: string) => (href === "/staff" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Panel" className="sin-barra -mx-5 flex gap-6 overflow-x-auto px-5 md:mx-0 md:flex-col md:gap-7 md:overflow-visible md:px-0">
      {groups.map((group) => (
        <div key={group.title} className="flex shrink-0 items-center gap-1 md:flex-col md:items-stretch">
          <p className="etiqueta hidden pb-2 text-meta text-tabaco md:block">{group.title}</p>
          {group.items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href) ? "page" : undefined}
              className={cn("whitespace-nowrap rounded-full px-3.5 py-2 text-nota text-arena hover:text-hueso md:rounded-none md:border-l md:border-linea md:px-4",
                "aria-[current=page]:bg-hueso aria-[current=page]:text-noche md:aria-[current=page]:border-acento md:aria-[current=page]:bg-transparent md:aria-[current=page]:text-hueso",
                focusRing)}>
              {item.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Pantallas anteriores al panel en Cromo: conservan su fondo claro dentro de una hoja hasta migrarlas. */
const CROMO = /^\/staff(\/(roles|editorial|vendedores|perfiles|anuncios\/[^/]+)(\/.*)?)?$/;

export function StaffContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (CROMO.test(pathname)) return <>{children}</>;
  return <div className="rounded-[1.25rem] bg-[#f5f2ec] p-5 text-stone-950 md:p-8">{children}</div>;
}
