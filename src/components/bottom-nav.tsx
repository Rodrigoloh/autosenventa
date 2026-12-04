"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Compass, House, Plus, UserRound } from "lucide-react";
import { UserMenu } from "@/components/user-menu";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

type Viewer = { username: string | null; displayName: string | null; role: "user" | "staff" | "admin" } | null;

const publicPrefixes = ["/autos", "/eventos", "/nosotros", "/u/", "/marcas/", "/categorias/", "/terminos", "/privacidad", "/guardados"];

/** El detalle tiene su propia barra de precio y /dev/ui no es parte del sitio. */
function hidden(pathname: string) {
  return /^\/autos\/[^/]+/.test(pathname) || pathname.startsWith("/dev");
}

/** Raya de 14 × 2 en naranja bajo el destino activo. */
export function NavIndicator() {
  return <span aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-3.5 rounded-full bg-acento" />;
}

/**
 * Barra inferior flotante, solo por debajo de `lg` (V5): vidrio de color fijo; solo el
 * indicador marca dónde estás. El + va relleno de naranja con el ícono en noche.
 */
export function BottomNav({ viewer, sellHref }: { viewer: Viewer; sellHref: string }) {
  const pathname = usePathname();
  if (hidden(pathname)) return null;
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  const current = pathname === "/" ? "inicio"
    : pathname.startsWith("/autos") ? "explorar"
      : pathname.startsWith("/guardados") ? "guardados"
        : pathname.startsWith("/cuenta") || pathname.startsWith("/login") ? "cuenta" : null;

  const item = (key: string, href: string, label: string, icon: React.ReactNode) => (
    <Link href={href} aria-label={label} aria-current={current === key ? "page" : undefined}
      className={cn("relative grid size-12 place-items-center rounded-full", current === key ? "text-hueso" : "text-tabaco hover:text-hueso", focusRing)}>
      {icon}
      {current === key ? <NavIndicator /> : null}
    </Link>
  );
  const icon = "size-[21px] stroke-[1.6]";

  return (
    <>
      {/* Espacio para que la barra no tape el final de la página. */}
      <div aria-hidden="true" className={cn("h-[calc(6.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden", isPublic && "public-shell")} />
      <nav aria-label="Navegación"
        className="vidrio fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex h-15 -translate-x-1/2 items-center gap-1 rounded-full border border-hueso/10 bg-[rgb(28_26_23/0.78)] px-2 shadow-[0_12px_36px_rgb(0_0_0/0.55)] lg:hidden">
        {item("inicio", "/", "Inicio", <House className={icon} aria-hidden="true" />)}
        {item("explorar", "/autos", "Explorar", <Compass className={icon} aria-hidden="true" />)}
        <Link href={sellHref} aria-label="Vender tu auto"
          className={cn("mx-1 grid size-11 place-items-center rounded-full bg-acento text-noche", focusRing)}>
          <Plus className="size-5 stroke-2" aria-hidden="true" />
        </Link>
        {item("guardados", "/guardados", "Guardados", <Bookmark className={icon} aria-hidden="true" />)}
        {viewer
          ? <UserMenu {...viewer} variant="barra" active={current === "cuenta"} />
          : item("cuenta", "/login", "Cuenta", <UserRound className={icon} aria-hidden="true" />)}
      </nav>
    </>
  );
}
