"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { focusRing } from "./styles";

export type TabItem = { id: string; label: string; content: ReactNode };

/** Cambian contenido en la misma página. Si cada opción tiene su URL, usa enlaces con aria-current. */
export function Tabs({ label, items, defaultTab, className }: {
  label: string;
  items: TabItem[];
  defaultTab?: string;
  className?: string;
}) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [selected, setSelected] = useState(defaultTab ?? items[0]?.id);

  function handleKeyDown(event: KeyboardEvent, index: number) {
    const last = items.length - 1;
    let next: number;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    setSelected(items[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label={label} className="flex overflow-x-auto border-b border-linea">
        {items.map((item, index) => {
          const active = item.id === selected;
          return (
            <button
              key={item.id}
              ref={(node) => { tabRefs.current[index] = node; }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-controls={`${baseId}-panel-${item.id}`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "min-h-11 shrink-0 border-b px-4 py-2 text-cuerpo",
                active ? "border-hueso text-hueso" : "border-transparent text-arena hover:text-hueso",
                focusRing,
                // Hacia adentro: la lista con desplazamiento recortaría el anillo.
                "focus-visible:-outline-offset-2 focus-visible:ring-0",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${baseId}-panel-${item.id}`}
          aria-labelledby={`${baseId}-tab-${item.id}`}
          hidden={item.id !== selected}
          tabIndex={0}
          className={cn("py-5", focusRing)}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
