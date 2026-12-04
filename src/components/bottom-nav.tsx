"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bookmark, Compass, House, Plus, UserRound } from "lucide-react";
import { UserMenu } from "@/components/user-menu";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

type Viewer = { username: string | null; displayName: string | null; role: "user" | "staff" | "admin" } | null;
type Level = "semana" | "destacados" | "explorar";

const publicPrefixes = ["/autos", "/eventos", "/nosotros", "/u/", "/marcas/", "/categorias/", "/terminos", "/privacidad", "/guardados"];

/** El detalle tiene su propia barra de precio y /dev/ui no es parte del sitio. */
function hidden(pathname: string) {
  return /^\/autos\/[^/]+/.test(pathname) || pathname.startsWith("/dev");
}

/**
 * Nivel de la sección que cruza el 60 % de la pantalla. Las secciones lo declaran con data-nivel;
 * en páginas sin niveles la barra queda en el primero (acento naranja).
 */
function useVisibleLevel(pathname: string) {
  const [level, setLevel] = useState<Level>("semana");
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main [data-nivel]"))
      .filter((section) => section.offsetParent !== null);
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.6;
      const current = sections.filter((section) => section.getBoundingClientRect().top <= line).at(-1) ?? sections[0];
      setLevel((current?.dataset.nivel as Level | undefined) ?? "semana");
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);
  return level;
}

/** Barra inferior flotante, solo por debajo de `lg`. Cambia de tinte con la sección visible. */
export function BottomNav({ viewer, sellHref }: { viewer: Viewer; sellHref: string }) {
  const pathname = usePathname();
  const level = useVisibleLevel(pathname);
  if (hidden(pathname)) return null;
  const isPublic = pathname === "/" || publicPrefixes.some((prefix) => pathname.startsWith(prefix));
  const current = pathname === "/" ? "inicio"
    : pathname.startsWith("/autos") ? "explorar"
      : pathname.startsWith("/guardados") ? "guardados"
        : pathname.startsWith("/cuenta") || pathname.startsWith("/login") ? "cuenta" : null;

  const item = (key: string, href: string, label: string, icon: React.ReactNode) => (
    <Link href={href} aria-label={label} aria-current={current === key ? "page" : undefined}
      className={cn("relative grid size-12 place-items-center rounded-full", current === key ? "text-hueso" : "text-[#9a9a9a] hover:text-hueso", focusRing)}>
      {icon}
      {current === key ? <span aria-hidden="true" className="absolute bottom-1.5 size-1 rounded-full bg-[var(--section-accent)]" /> : null}
    </Link>
  );
  const icon = "size-[21px] stroke-[1.6]";

  return (
    <>
      {/* Espacio para que la barra no tape el final de la página. */}
      <div aria-hidden="true" className={cn("h-[calc(6.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden", isPublic && "public-shell")} />
      <nav aria-label="Navegación" data-nivel={level}
        className="vidrio fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex h-15 -translate-x-1/2 items-center gap-1 rounded-full border border-hueso/10 bg-[var(--section-glass)] px-2 shadow-[0_12px_36px_rgb(0_0_0/0.55)] transition-colors duration-300 lg:hidden [&_*]:transition-colors [&_*]:duration-300">
        {item("inicio", "/", "Inicio", <House className={icon} aria-hidden="true" />)}
        {item("explorar", "/autos", "Explorar", <Compass className={icon} aria-hidden="true" />)}
        <Link href={sellHref} aria-label="Vender tu auto"
          className={cn("mx-1 grid size-11 place-items-center rounded-full bg-[var(--section-accent)] text-[var(--section-on-accent)]", focusRing)}>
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
