import { cn } from "@/lib/utils";

export function StaffHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="grid gap-2">
      <p className="etiqueta text-meta text-tabaco">{eyebrow}</p>
      <h1 className="titulo text-titulo-s md:text-titulo-m">{title}</h1>
      {children ? <div className="max-w-2xl text-nota text-arena">{children}</div> : null}
    </header>
  );
}

export function StaffSection({ title, aside, className, children }: { title: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("grid content-start gap-4", className)}>
      <div className="flex items-baseline justify-between gap-4 border-b border-linea pb-3">
        <h2 className="text-guia font-medium">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Aviso fijo mientras BR-27 use el adaptador simulado. */
export function MockNotice() {
  return <p className="etiqueta rounded-full border border-dashed border-punteado px-3 py-1.5 text-meta text-tabaco">Datos simulados · BR-27</p>;
}
