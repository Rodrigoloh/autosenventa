import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export type VisitChecklistItem = {
  id: string;
  /**
   * disclosed: hay defectos declarados. declared: hay otra información declarada.
   * unknown: no hay datos, que no es lo mismo que «sin defectos».
   */
  state: "disclosed" | "declared" | "unknown";
  text: string;
  source: string;
  /** Ancla a la sección con el detalle. */
  href?: string;
};

const dotClass = {
  disclosed: "bg-acento",
  declared: "border border-hueso",
  unknown: "border border-dashed border-tabaco",
};

/** «Antes de ir a verlo». El punto es decorativo: el texto siempre explica el estado. */
export function VisitChecklist({ items, className }: { items: VisitChecklistItem[]; className?: string }) {
  return (
    <ul className={cn("border-t border-hueso", className)}>
      {items.map((item) => {
        const content = (
          <>
            <span aria-hidden="true" className={cn("mt-2 size-2 shrink-0 rounded-full", dotClass[item.state])} />
            <span className="min-w-0">
              <span className={cn("block decoration-1 underline-offset-6 group-hover:underline", item.state === "unknown" && "text-arena")}>{item.text}</span>
              <span className="block text-nota text-tabaco">{item.source}</span>
            </span>
          </>
        );
        return (
          <li key={item.id} className="border-b border-linea">
            {item.href
              ? <a href={item.href} className={cn("group flex gap-3.5 py-3.5", focusRing)}>{content}</a>
              : <div className="flex gap-3.5 py-3.5">{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}
