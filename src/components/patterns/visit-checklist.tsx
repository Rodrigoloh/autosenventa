import { Check } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export type VisitChecklistItem = {
  id: "mantenimiento" | "detalles" | "documentos";
  label: string;
  /** included: el vendedor dio información. missing: no la dio, que no es lo mismo que «no hay nada». */
  state: "included" | "missing";
  /** «Incluido», «Sin detalle», «Declarados» o «Sin información». */
  status: string;
  /** Resumen corto de lo declarado, si lo hay. */
  note?: string;
  /** Ancla a la sección con el detalle. */
  href?: string;
};

/** «Lo que cuenta el vendedor». Tres renglones fijos; el estado siempre va escrito, la marca es decorativa. */
export function VisitChecklist({ items, className }: { items: VisitChecklistItem[]; className?: string }) {
  return (
    <ul className={cn("border-t border-hueso", className)}>
      {items.map((item) => {
        const included = item.state === "included";
        const content = (
          <>
            <span className="min-w-0">
              <span className="block">{item.label}</span>
              {item.note ? <span className="block text-nota text-tabaco">{item.note}</span> : null}
            </span>
            <span className={cn("etiqueta flex shrink-0 items-center gap-1.5 text-meta", included ? "text-hueso" : "text-tabaco")}>
              {included ? <Check aria-hidden="true" className="size-3.5 stroke-[2.5] text-acento" /> : null}
              {item.status}
            </span>
          </>
        );
        const row = "flex items-baseline justify-between gap-4 py-3.5";
        return (
          <li key={item.id} className="border-b border-linea">
            {item.href
              ? <a href={item.href} className={cn("group", row, "[&>span:first-child>span:first-child]:decoration-1 [&>span:first-child>span:first-child]:underline-offset-6 hover:[&>span:first-child>span:first-child]:underline", focusRing)}>{content}</a>
              : <div className={row}>{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}
