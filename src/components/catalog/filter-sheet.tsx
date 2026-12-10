"use client";

import { Drawer } from "@base-ui/react/drawer";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import type { MarketplaceFilters } from "@/lib/marketplace-filters";
import { cn } from "@/lib/utils";
import { draftFromFilters, draftHref, EMPTY_DRAFT, FilterFields, totalLabel, useDraft, useLiveTotal } from "./filter-controls";

/** Cuántos filtros de la hoja están activos (para el botón «Filtros»). */
export function activeFilterCount(filters: MarketplaceFilters) {
  const draft = draftFromFilters(filters);
  const free = [filters.priceMin !== null || filters.priceMax !== null, filters.yearMin !== null || filters.yearMax !== null].filter(Boolean).length;
  return [draft.budget, draft.era, draft.transmission, draft.style, draft.location].filter(Boolean).length + free;
}

/**
 * Hoja de filtros móvil (Movil-Explorar): se arrastra hacia abajo para cerrar. «Limpiar» y «Ver N autos»
 * quedan fijos abajo; el total se recalcula 300 ms después del último cambio.
 */
export function FilterSheet({ filters, total }: { filters: MarketplaceFilters; total: number }) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(filters);
  return (
    <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="down">
      <Drawer.Trigger className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-hueso px-4 text-nota font-medium text-noche", focusRing)}>
        <SlidersHorizontal className="size-4" aria-hidden="true" />Filtros{count ? <span className="etiqueta text-meta">· {count}</span> : null}
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/55 opacity-[calc(1-var(--drawer-swipe-strength,0))] transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          {/* Contenido montado solo con la hoja abierta: el borrador arranca de la URL cada vez. */}
          {open ? <SheetPopup filters={filters} total={total} close={() => setOpen(false)} /> : null}
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function SheetPopup({ filters, total, close }: { filters: MarketplaceFilters; total: number; close: () => void }) {
  const router = useRouter();
  const [draft, setDraft] = useDraft(filters);
  const live = useLiveTotal(filters, draft, total);
  return (
    <Drawer.Popup
      className="cromo-privado flex max-h-[calc(100dvh-3rem)] w-full flex-col rounded-t-[1.25rem] bg-[#1c1a17] text-hueso outline-none [transform:translateY(var(--drawer-swipe-movement-y,0))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)] data-[swiping]:duration-0 motion-reduce:transition-none">
      <div aria-hidden="true" className="flex justify-center pt-2.5 pb-1"><span className="h-1 w-10 rounded-full bg-hueso/25" /></div>
      <div className="flex items-center justify-between px-5 pt-1 pb-2">
        <Drawer.Title className="titulo text-[1.75rem] tracking-[-0.04em]">Filtros</Drawer.Title>
        <Drawer.Close aria-label="Cerrar filtros" className={cn("grid size-10 place-items-center rounded-full bg-hueso/10 text-hueso", focusRing)}>
          <X className="size-4" aria-hidden="true" />
        </Drawer.Close>
      </div>
      <Drawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-6">
        <FilterFields draft={draft} setDraft={setDraft} />
      </Drawer.Content>
      <div className="flex items-center gap-3 border-t border-linea px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => setDraft(() => EMPTY_DRAFT)} className={cn("h-12.5 px-1.5 text-[0.9375rem] text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>Limpiar</button>
        <button type="button" aria-live="polite" disabled={live === 0}
          onClick={() => { close(); router.push(draftHref(filters, draft)); }}
          className={cn("h-12.5 flex-1 rounded-full bg-hueso text-base font-medium text-noche disabled:bg-hueso/40", focusRing)}>
          {totalLabel(live)}
        </button>
      </div>
    </Drawer.Popup>
  );
}

/** Columna de escritorio: los mismos controles; «Ver N autos» aplica. */
export function FilterColumn({ filters, total }: { filters: MarketplaceFilters; total: number }) {
  const router = useRouter();
  const [draft, setDraft] = useDraft(filters);
  const live = useLiveTotal(filters, draft, total);
  return (
    <section aria-label="Filtros" className="cromo-privado grid gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="titulo text-titulo-xs">Filtros</h2>
        <button type="button" onClick={() => setDraft(() => EMPTY_DRAFT)} className={cn("text-nota text-arena underline-offset-4 hover:text-hueso hover:underline", focusRing)}>Limpiar</button>
      </div>
      <FilterFields draft={draft} setDraft={setDraft} />
      <button type="button" aria-live="polite" disabled={live === 0} onClick={() => router.push(draftHref(filters, draft))}
        className={cn("h-11 rounded-full bg-hueso text-nota font-medium text-noche hover:bg-hueso/90 disabled:bg-hueso/40", focusRing)}>
        {totalLabel(live)}
      </button>
    </section>
  );
}
