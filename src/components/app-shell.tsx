import { AppShellNav } from "@/components/app-shell-nav";
import { cn } from "@/lib/utils";

/**
 * Estructura de las páginas privadas (Mi cuenta y Staff) en Cromo V5: fondo noche, navegación lateral
 * con el destino activo marcado en naranja y contenido a la derecha. `dense` compacta el contenido (staff).
 */
export function AppShell({ title, nav, action, footer, children, dense = false }: {
  title: string; nav: { href: string; label: string }[]; children: React.ReactNode;
  action?: React.ReactNode; footer?: React.ReactNode; dense?: boolean;
}) {
  return (
    <main data-fondo="noche" className={cn("cromo-privado mx-auto grid w-full max-w-7xl flex-1 gap-8 px-5 py-8 text-cuerpo md:grid-cols-[13.5rem_minmax(0,1fr)] md:gap-12 lg:px-8 lg:py-12", dense && "privado-denso")}>
      <aside className="flex flex-col md:sticky md:top-24 md:self-start">
        <p className="antetitulo mb-4 text-acento">{title}</p>
        <AppShellNav items={nav} />
        {action ? <div className="mt-6">{action}</div> : null}
        {footer ? <div className="mt-8 border-t pt-5">{footer}</div> : null}
      </aside>
      <div className="min-w-0">{children}</div>
    </main>
  );
}
