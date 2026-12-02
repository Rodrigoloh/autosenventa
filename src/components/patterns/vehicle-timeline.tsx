import { buildTimeline, type TimelineEvent } from "@/lib/timeline";
import { cn } from "@/lib/utils";

const formatKm = (value: number) => `${new Intl.NumberFormat("es-MX").format(value)} km`;

/** Bitácora: solo eventos con fecha declarada. Muestra los huecos y no estima datos. */
export function VehicleTimeline({ events, className }: { events: TimelineEvent[]; className?: string }) {
  const items = buildTimeline(events);
  if (!items.length) {
    return <p className={cn("text-arena", className)}>El propietario todavía no agrega eventos con fecha.</p>;
  }

  return (
    <div className={className}>
      <p className="mb-4 text-nota text-tabaco">Fechas y kilometrajes declarados por el propietario.</p>
      <ol className="ml-1 grid gap-5 border-l border-punteado pl-5">
        {items.map((item, index) => item.kind === "gap" ? (
          <li key={`gap-${item.from}`} className="text-nota text-arena">
            {item.from === item.to ? `Sin información de ${item.from}` : `Sin información de ${item.from} a ${item.to}`}
          </li>
        ) : (
          <li key={item.id} className="relative">
            <span
              aria-hidden="true"
              className={cn(
                "absolute rounded-full",
                // Centrados sobre la línea de 1 px, que queda a 20 px del texto.
                index === items.length - 1 ? "top-1 -left-[26px] size-[11px] bg-acento" : "top-[5px] -left-[25px] size-[9px] bg-hueso",
              )}
            />
            <p className="etiqueta text-dato text-arena">
              {item.year} · {item.mileageKm === null ? "Km sin información" : formatKm(item.mileageKm)}
            </p>
            <p className="mt-1">{item.text}</p>
            {item.note ? <p className="text-nota text-tabaco">{item.note}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
