import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Para estados vacíos, de error y sin permisos. `icon` es decorativo. */
export function EmptyState({ title, description, icon, actions, headingLevel = 2, className }: {
  title: string;
  description: string;
  icon?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cn("grid content-start justify-items-start gap-3 py-8 text-tinta", className)}>
      {icon ? <div aria-hidden="true" className="text-grafito [&_svg]:size-8">{icon}</div> : null}
      <Heading className="titulo text-titulo-s">{title}</Heading>
      <p className="max-w-[60ch] text-cuerpo text-grafito">{description}</p>
      {actions ? <div className="mt-2 flex flex-wrap gap-3">{actions}</div> : null}
    </section>
  );
}
