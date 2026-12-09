"use client";

import { Drawer } from "@base-ui/react/drawer";
import { Popover } from "@base-ui/react/popover";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRight, ChevronDown, X } from "lucide-react";
import { getRecentPage } from "@/app/recent-actions";
import { EraSlider, LocationPicker, PriceSlider, StyleChips } from "@/components/catalog/filter-controls";
import { ListingTile } from "@/components/home-desktop/listing-tile";
import { focusRing } from "@/components/ui/styles";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import {
  activeRecentFilters, appendUnique, EMPTY_RECENT_FILTERS, recentExploreHref, type RecentFilters,
} from "@/lib/recent-feed";
import { cn } from "@/lib/utils";

type FilterKey = "era" | "budget" | "style" | "location";
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "era", label: "Año" }, { key: "budget", label: "Precio" }, { key: "style", label: "Tipo" }, { key: "location", label: "Ciudad" },
];

const DESKTOP = "(min-width: 64rem)";
function useDesktop() {
  return useSyncExternalStore(
    (notify) => { const query = matchMedia(DESKTOP); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); },
    () => matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** Alto del header sticky: la fila de filtros se pega justo debajo. */
function useHeaderHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const header = document.querySelector("body > header");
    if (!(header instanceof HTMLElement)) return;
    const update = () => setHeight(header.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return height;
}

/**
 * Nivel 04: Recién publicados. 12 autos al inicio y 12 más al acercarse al final (IntersectionObserver),
 * con «Cargar más» como respaldo accesible. La fila Año · Precio · Tipo · Ciudad se pega bajo el header
 * mientras dura la sección; cada filtro abre hoja (móvil) o popover (escritorio) y al aplicarlo la lista se reinicia.
 */
export function RecentFeed({ initial, initialHasMore }: { initial: PublicListingSummary[]; initialHasMore: boolean }) {
  const [filters, setFilters] = useState<RecentFilters>(EMPTY_RECENT_FILTERS);
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const headerHeight = useHeaderHeight();

  const load = useCallback(async (next: RecentFilters, nextPage: number) => {
    const id = ++request.current;
    setLoading(true); setError(false);
    try {
      const result = await getRecentPage(next, nextPage);
      if (id !== request.current) return; // Respuesta vieja: llegó otra búsqueda después.
      setItems((current) => nextPage === 1 ? result.items : appendUnique(current, result.items));
      setPage(nextPage); setHasMore(result.hasMore);
    } catch {
      if (id === request.current) setError(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  const loadMore = useCallback(() => { if (!loading && hasMore && !error) void load(filters, page + 1); }, [loading, hasMore, error, load, filters, page]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) loadMore(); }, { rootMargin: "600px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const apply = (next: RecentFilters) => {
    setFilters(next); setItems([]); setHasMore(false);
    void load(next, 1);
  };
  const chips = activeRecentFilters(filters);

  return (
    <section aria-labelledby="recientes-titulo" data-nivel="inventario" data-recientes
      className="ritmo-home ritmo-home-final bg-[linear-gradient(180deg,var(--color-nivel-inventario)_0px,var(--color-noche)_10rem)]">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <p className="antetitulo pb-2.5 text-acento">04 · Recién publicados</p>
        <h2 id="recientes-titulo" className="titulo mb-5 text-titulo-s lg:mb-7">Recién publicados</h2>
      </div>
      {/* Sticky dentro de la sección: se suelta cuando la sección termina. */}
      <div data-filtros-recientes style={{ top: headerHeight }}
        className="vidrio sticky z-20 border-y border-hueso/6 bg-[rgb(17_17_17/0.86)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-2.5 lg:px-8">
          <div role="toolbar" aria-label="Filtrar recién publicados" className="sin-barra -mx-1 flex gap-2 overflow-x-auto px-1">
            {FILTERS.map((filter) => (
              <FilterButton key={filter.key} filterKey={filter.key} label={filter.label} filters={filters} onApply={apply} />
            ))}
          </div>
          {chips.length ? (
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtros activos">
              {chips.map((chip) => (
                <button key={chip.key} type="button" aria-label={`Quitar ${chip.label}`}
                  onClick={() => apply({ ...filters, [chip.key]: chip.key === "location" ? null : "" })}
                  className={cn("etiqueta inline-flex h-7.5 items-center gap-1.5 rounded-full bg-hueso/10 pr-2 pl-3 text-meta text-hueso hover:bg-hueso/16", focusRing)}>
                  {chip.label}<X className="size-3" aria-hidden="true" />
                </button>
              ))}
              <button type="button" onClick={() => apply(EMPTY_RECENT_FILTERS)}
                className={cn("h-7.5 px-2 text-nota text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>Limpiar</button>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-5 pt-5 lg:px-8 lg:pt-7">
        <ul className="grid grid-cols-1 gap-4 min-[34rem]:grid-cols-2 lg:grid-cols-4 lg:gap-5" aria-busy={loading}>
          {items.map((listing) => <li key={listing.id} data-listing-id={listing.id}><ListingTile listing={listing} /></li>)}
        </ul>
        <div ref={sentinel} aria-hidden="true" className="h-px" />
        <div className="mt-8 flex flex-col items-center gap-4 text-center">
          <p role="status" className="etiqueta text-meta text-arena">
            {loading ? "Cargando autos…" : error ? "" : !hasMore ? (items.length ? "No hay más autos" : "No hay autos con estos filtros") : ""}
          </p>
          {error ? <p role="alert" className="text-nota text-peligro">No pudimos cargar más autos.</p> : null}
          {hasMore && !loading ? (
            <button type="button" onClick={() => { setError(false); void load(filters, page + 1); }}
              className={cn("inline-flex min-h-11 items-center rounded-full border border-hueso/16 px-6 text-nota text-hueso hover:border-hueso/40", focusRing)}>
              {error ? "Reintentar" : "Cargar más"}
            </button>
          ) : null}
          <Link href={recentExploreHref(filters)} className={cn("inline-flex min-h-12 items-center gap-2 rounded-full border border-hueso/16 px-7 text-cuerpo text-hueso hover:border-hueso/40", focusRing)}>
            Ver todo en Explorar <ArrowRight className="size-4 stroke-[1.6] text-acento" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Un filtro: borrador propio mientras el panel está abierto; «Aplicar» lo confirma y reinicia la lista. */
function FilterButton({ filterKey, label, filters, onApply }: { filterKey: FilterKey; label: string; filters: RecentFilters; onApply: (next: RecentFilters) => void }) {
  const desktop = useDesktop();
  const [open, setOpen] = useState(false);
  const active = Boolean(filters[filterKey]);
  const trigger = cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-nota transition-colors", focusRing,
    active ? "border-hueso bg-hueso text-noche" : "border-hueso/16 text-hueso hover:border-hueso/40");
  const content = open ? <FilterPanel filterKey={filterKey} filters={filters} onApply={(next) => { setOpen(false); onApply(next); }} /> : null;
  const inner = <>{label}<ChevronDown className="size-3.5" aria-hidden="true" /></>;

  if (desktop) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className={trigger}>{inner}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} align="start" className="z-40">
            <Popover.Popup className="cromo-privado w-[22rem] rounded-[1rem] border border-hueso/10 bg-[#1c1a17] p-5 text-hueso shadow-[0_18px_40px_rgb(0_0_0/0.5)] outline-none">
              <Popover.Title className="sr-only">{label}</Popover.Title>
              {content}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    );
  }
  return (
    <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="down">
      <Drawer.Trigger className={trigger}>{inner}</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/55 transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup className="cromo-privado flex max-h-[calc(100dvh-3rem)] w-full flex-col rounded-t-[1.25rem] bg-[#1c1a17] text-hueso outline-none [transform:translateY(var(--drawer-swipe-movement-y,0))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)] data-[swiping]:duration-0 motion-reduce:transition-none">
            <div aria-hidden="true" className="flex justify-center pt-2.5 pb-1"><span className="h-1 w-10 rounded-full bg-hueso/25" /></div>
            <div className="flex items-center justify-between px-5 pt-1 pb-2">
              <Drawer.Title className="titulo text-[1.75rem] tracking-[-0.04em]">{label}</Drawer.Title>
              <Drawer.Close aria-label={`Cerrar ${label}`} className={cn("grid size-10 place-items-center rounded-full bg-hueso/10 text-hueso", focusRing)}>
                <X className="size-4" aria-hidden="true" />
              </Drawer.Close>
            </div>
            <Drawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {content}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function FilterPanel({ filterKey, filters, onApply }: { filterKey: FilterKey; filters: RecentFilters; onApply: (next: RecentFilters) => void }) {
  const [draft, setDraft] = useState(filters);
  const set = <K extends FilterKey>(key: K) => (value: RecentFilters[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const field: Record<FilterKey, ReactNode> = {
    era: <EraSlider value={draft.era} onChange={set("era")} />,
    budget: <PriceSlider value={draft.budget} onChange={set("budget")} />,
    style: <StyleChips value={draft.style} onChange={set("style")} />,
    location: <LocationPicker value={draft.location} onChange={set("location")} />,
  };
  return (
    <div className="grid gap-5">
      {field[filterKey]}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setDraft((current) => ({ ...current, [filterKey]: filterKey === "location" ? null : "" }))}
          className={cn("h-11 px-1.5 text-nota text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>Quitar</button>
        <button type="button" onClick={() => onApply(draft)}
          className={cn("h-11 flex-1 rounded-full bg-hueso text-nota font-medium text-noche hover:bg-hueso/90", focusRing)}>Aplicar</button>
      </div>
    </div>
  );
}
