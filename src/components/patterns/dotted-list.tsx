import Link from "next/link";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { UnbrokenName } from "./unbroken-name";

// Los puntos y el valor se alinean con la última línea si el texto de la izquierda ocupa varias.
const rowClass = "flex [align-items:last_baseline] gap-3 border-b border-linea";

function Dots() {
  return <span aria-hidden="true" className="min-w-5 flex-1 -translate-y-1 border-b border-dotted border-punteado" />;
}

export type InventoryItem = { id: string; href: string; name: string; note?: string; price: string };

/** Patrón firma de DRVN: todo a la vista, con precio. */
export function InventoryList({ items, className }: { items: InventoryItem[]; className?: string }) {
  return (
    <ul className={cn("border-t border-hueso", className)}>
      {items.map((item) => (
        <li key={item.id}>
          <Link href={item.href} className={cn("group py-4", rowClass, focusRing)}>
            <span className="min-w-0 text-guia decoration-1 underline-offset-6 group-hover:underline">
              <UnbrokenName>{item.name}</UnbrokenName>
              {item.note ? <> <span className="acento-serif text-nombre text-arena">{item.note}</span></> : null}
            </span>
            <Dots />
            <span className="shrink-0 text-guia tabular-nums">{item.price}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** `null` significa que el propietario no dio el dato. */
export function SpecSheet({ items, className }: {
  items: Array<{ label: string; value: string | null }>;
  className?: string;
}) {
  return (
    <dl className={cn("border-t border-hueso", className)}>
      {items.map((item) => (
        <div key={item.label} className={cn("py-3", rowClass)}>
          <dt className="shrink-0">{item.label}</dt>
          <Dots />
          <dd className={cn("etiqueta min-w-0 text-right text-dato wrap-break-word", item.value ? "text-hueso" : "text-tabaco")}>
            {item.value ?? "Sin información"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
