"use client";

import { Drawer } from "@base-ui/react/drawer";
import { Popover } from "@base-ui/react/popover";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { getRecentPage } from "@/app/recent-actions";
import { EraSlider, LocationPicker, PriceSlider, StyleChips, totalLabel, useLiveTotal } from "@/components/catalog/filter-controls";
import { ListingTile } from "@/components/home-desktop/listing-tile";
import { focusRing } from "@/components/ui/styles";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import {
  appendUnique, EMPTY_RECENT_FILTERS, recentExploreHref, recentMarketplaceFilters, recentPillValue, type RecentFilters,
} from "@/lib/recent-feed";
import { cn } from "@/lib/utils";

type FilterKey = "era" | "budget" | "style" | "location";
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "era", label: "Año" }, { key: "budget", label: "Precio" }, { key: "style", label: "Tipo" }, { key: "location", label: "Ciudad" },
];

const BASE_FILTERS = recentMarketplaceFilters(EMPTY_RECENT_FILTERS);

/** Píldoras desde 768 px; debajo, botón «Filtros» con hoja. Header de escritorio desde 1024 px. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => { const list = matchMedia(query); list.addEventListener("change", notify); return () => list.removeEventListener("change", notify); },
    () => matchMedia(query).matches,
    () => false,
  );
}

const SALIDA_MS = 200;

/**
 * Acople al header: cuando la fila de píldoras llega bajo el header, pasa a su superficie; al salir la sección,
 * regresa. Estados: off → entrando (montada, invisible) → on; on → saliendo (200 ms) → off. Con un panel abierto
 * no cambia, para no desmontar su disparador.
 */
function useDock(inline: React.RefObject<HTMLDivElement | null>, frozen: boolean) {
  const [dock, setDock] = useState<"off" | "entering" | "on" | "leaving">("off");
  const state = useRef(dock);
  const frozenRef = useRef(frozen);
  useEffect(() => { state.current = dock; frozenRef.current = frozen; });
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("body > header");
    const row = inline.current;
    const section = row?.closest("section");
    if (!header || !row || !section) return;
    let base = header.offsetHeight;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      frame = 0;
      if (frozenRef.current) return;
      if (state.current === "off") base = header.offsetHeight;
      const docked = row.getBoundingClientRect().top < base && section.getBoundingClientRect().bottom > base + 160;
      const current = state.current;
      if (docked && (current === "off" || current === "leaving")) {
        clearTimeout(timer);
        setDock("entering");
        requestAnimationFrame(() => requestAnimationFrame(() => setDock((now) => (now === "entering" ? "on" : now))));
      } else if (!docked && (current === "on" || current === "entering")) {
        setDock("leaving");
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        timer = setTimeout(() => setDock((now) => (now === "leaving" ? "off" : now)), reduce ? 0 : SALIDA_MS);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [inline]);
  return dock;
}

/**
 * Nivel 04: Recién publicados. 12 autos al inicio y 12 más al acercarse al final (IntersectionObserver),
 * con «Cargar más» como respaldo accesible. La fila Año · Precio · Tipo · Ciudad se pega bajo el header
 * mientras dura la sección; cada filtro abre hoja (móvil) o popover (escritorio) y al aplicarlo la lista se reinicia.
 */
export function RecentFeed({ initial, initialHasMore, initialTotal }: { initial: PublicListingSummary[]; initialHasMore: boolean; initialTotal: number }) {
  const [filters, setFilters] = useState<RecentFilters>(EMPTY_RECENT_FILTERS);
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const inline = useRef<HTMLDivElement>(null);
  const wide = useMedia("(min-width: 48rem)");
  const desktop = useMedia("(min-width: 64rem)");
  const [openKey, setOpenKey] = useState<FilterKey | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const dock = useDock(inline, openKey !== null || sheetOpen);
  // Solo se busca con la fila acoplada, que nunca ocurre en el servidor.
  // < 768 px: botón compacto junto al buscador. 768–1023: segunda fila del header. ≥ 1024: a la derecha del buscador.
  const target = dock === "off" ? null : document.querySelector<HTMLElement>(
    !wide ? "[data-header-filtros-compacto]" : desktop ? "[data-header-filtros='escritorio']" : "[data-header-filtros-contenido]");

  const load = useCallback(async (next: RecentFilters, nextPage: number) => {
    const id = ++request.current;
    setLoading(true); setError(false);
    try {
      const result = await getRecentPage(next, nextPage);
      if (id !== request.current) return; // Respuesta vieja: llegó otra búsqueda después.
      setItems((current) => nextPage === 1 ? result.items : appendUnique(current, result.items));
      setPage(nextPage); setHasMore(result.hasMore); setTotal(result.total);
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
  const active = FILTERS.some((filter) => filters[filter.key]);
  // Una sola copia es interactiva: la del header mientras está acoplada, la de la sección el resto del tiempo.
  const pills = (inHeader: boolean) => (
    <div role="toolbar" aria-label="Filtrar recién publicados" className={cn("sin-barra flex items-center gap-2 overflow-x-auto", inHeader ? "px-4 lg:px-0" : "px-5 lg:px-0")}>
      {FILTERS.map((filter) => (
        <FilterButton key={filter.key} filterKey={filter.key} label={filter.label} filters={filters} onApply={apply}
          open={openKey === filter.key && inHeader === (dock !== "off")} setOpen={(next) => setOpenKey(next ? filter.key : null)} />
      ))}
      {active ? (
        <button type="button" onClick={() => apply(EMPTY_RECENT_FILTERS)}
          className={cn("shrink-0 px-1.5 text-nota whitespace-nowrap text-hueso/70 underline-offset-4 hover:text-hueso hover:underline", focusRing)}>Limpiar</button>
      ) : null}
    </div>
  );

  const count = FILTERS.filter((filter) => filters[filter.key]).length;
  // Móvil: un solo botón con el mismo lenguaje que el buscador; con filtros activos, «Filtros · N».
  const filtersButton = (compact: boolean) => (
    <button type="button" onClick={() => setSheetOpen(true)} aria-label={count ? `Filtros, ${count} activos` : "Filtros"}
      className={cn("inline-flex h-[2.625rem] shrink-0 items-center gap-2 rounded-full bg-[#1b1916] text-nota text-hueso/70 transition-colors hover:text-hueso", focusRing,
        compact ? "px-3" : "px-4", count && "text-hueso")}>
      <SlidersHorizontal className="size-4 stroke-[1.6]" aria-hidden="true" />
      {compact ? (count ? <span className="etiqueta text-meta">{count}</span> : null) : <span>Filtros{count ? ` · ${count}` : ""}</span>}
    </button>
  );

  return (
    <section aria-labelledby="recientes-titulo" data-nivel="inventario" data-recientes
      className="ritmo-home ritmo-home-final bg-[linear-gradient(180deg,var(--color-nivel-inventario)_0px,var(--color-noche)_10rem)]">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <p className="antetitulo pb-2.5 text-acento">04 · Recién publicados</p>
        {/* Escritorio: título y píldoras en la misma línea. Móvil: píldoras debajo, con scroll horizontal sin barra. */}
        <div className="flex items-center justify-between gap-4 md:flex-col md:items-stretch lg:flex-row lg:items-end lg:gap-8">
          <h2 id="recientes-titulo" className="titulo text-titulo-s">Recién publicados</h2>
          <div ref={inline} data-filtros-recientes data-acoplada={dock === "off" ? undefined : ""}
            aria-hidden={dock === "off" ? undefined : true} inert={dock === "off" ? undefined : true}
            className={cn("min-w-0 md:-mx-5 lg:mx-0", dock !== "off" && "invisible")}>
            <div className="md:hidden">{filtersButton(false)}</div>
            <div className="hidden md:block">{pills(false)}</div>
          </div>
        </div>
      </div>
      {dock !== "off" && target ? createPortal(
        <div data-filtros-header data-visible={dock === "on" ? "" : undefined}
          className={cn("min-w-0 flex-1 transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none",
            dock === "on" ? "translate-y-0 opacity-100" : "-translate-y-1.5 opacity-0")}>
          {wide ? <div className="pb-2.5 lg:pb-0">{pills(true)}</div> : filtersButton(true)}
        </div>, target) : null}
      <FiltersSheet open={sheetOpen} setOpen={setSheetOpen} filters={filters} total={total ?? initialTotal} onApply={apply} />
      <div className="mx-auto max-w-7xl px-5 pt-6 lg:px-8 lg:pt-8">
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
/** Píldora (≥ 768 px): popover con su filtro. Valores largos se recortan a ~180 px; el completo va en title y en el panel. */
function FilterButton({ filterKey, label, filters, onApply, open, setOpen }: {
  filterKey: FilterKey; label: string; filters: RecentFilters; onApply: (next: RecentFilters) => void;
  open: boolean; setOpen: (open: boolean) => void;
}) {
  const value = recentPillValue(filters, filterKey);
  // Mismo lenguaje que el buscador del header: píldora de su alto y radio, sin contorno.
  const trigger = cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-4 text-nota whitespace-nowrap transition-colors", focusRing,
    value ? "bg-hueso font-medium text-noche" : "bg-[#1b1916] text-hueso/70 hover:text-hueso");
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={trigger} title={value || undefined}>
        <span className="sr-only">{label}{value ? ": " : ""}</span>
        <span aria-hidden={value ? undefined : true} className="max-w-[180px] truncate">{value || label}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 stroke-[1.6]", value ? "opacity-60" : "opacity-45")} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" className="z-40">
          <Popover.Popup className="cromo-privado w-[22rem] rounded-[1.25rem] bg-[#1b1916] p-5 text-hueso shadow-[0_24px_60px_-12px_rgb(0_0_0/0.6)] outline-none">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            {open ? <FilterPanel filterKey={filterKey} filters={filters} onApply={(next) => { setOpen(false); onApply(next); }} /> : null}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

const SHEET_FIELDS = "divide-y divide-hueso/6 [&>div]:py-5 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0";

/**
 * Móvil (< 768 px): los cuatro filtros juntos en una hoja. «Ver N autos» cuenta en vivo (300 ms) con
 * `get_marketplace_total`; «Limpiar» vacía el borrador. Se aplica al confirmar.
 */
function FiltersSheet({ open, setOpen, filters, total, onApply }: {
  open: boolean; setOpen: (open: boolean) => void; filters: RecentFilters; total: number; onApply: (next: RecentFilters) => void;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="down">
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/45 transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          {open ? <SheetBody filters={filters} total={total} onApply={(next) => { setOpen(false); onApply(next); }} /> : null}
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function SheetBody({ filters, total, onApply }: { filters: RecentFilters; total: number; onApply: (next: RecentFilters) => void }) {
  const [draft, setDraft] = useState(filters);
  const set = <K extends FilterKey>(key: K) => (value: RecentFilters[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const live = useLiveTotal(BASE_FILTERS, { ...draft, transmission: "" }, total);
  return (
    <Drawer.Popup className="cromo-privado flex max-h-[calc(100dvh-3rem)] w-full flex-col rounded-t-[1.25rem] bg-[#1b1916] text-hueso shadow-[0_-20px_60px_-12px_rgb(0_0_0/0.6)] outline-none [transform:translateY(var(--drawer-swipe-movement-y,0))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)] data-[swiping]:duration-0 motion-reduce:transition-none">
      <div aria-hidden="true" className="flex justify-center pt-2.5 pb-1"><span className="h-1 w-10 rounded-full bg-hueso/25" /></div>
      <div className="flex items-center justify-between px-5 pt-1 pb-2">
        <Drawer.Title className="titulo text-[1.75rem] tracking-[-0.04em]">Filtros</Drawer.Title>
        <Drawer.Close aria-label="Cerrar filtros" className={cn("grid size-10 place-items-center rounded-full bg-hueso/10 text-hueso", focusRing)}>
          <X className="size-4" aria-hidden="true" />
        </Drawer.Close>
      </div>
      <Drawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-6">
        <div className={SHEET_FIELDS}>
          <div><EraSlider value={draft.era} onChange={set("era")} /></div>
          <div><PriceSlider value={draft.budget} onChange={set("budget")} /></div>
          <div><StyleChips value={draft.style} onChange={set("style")} /></div>
          <div><LocationPicker value={draft.location} onChange={set("location")} /></div>
        </div>
      </Drawer.Content>
      <div className="flex items-center gap-3 px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-12px_24px_-12px_rgb(0_0_0/0.5)]">
        <button type="button" onClick={() => setDraft(EMPTY_RECENT_FILTERS)}
          className={cn("h-12.5 px-1.5 text-[0.9375rem] text-hueso/70 underline-offset-4 hover:text-hueso hover:underline", focusRing)}>Limpiar</button>
        <button type="button" aria-live="polite" disabled={live === 0} onClick={() => onApply(draft)}
          className={cn("h-12.5 flex-1 rounded-full bg-hueso text-base font-medium text-noche disabled:bg-hueso/40", focusRing)}>
          {totalLabel(live)}
        </button>
      </div>
    </Drawer.Popup>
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
  const value = recentPillValue(draft, filterKey);
  return (
    <div className="grid gap-5">
      {value ? <p className="text-nota text-hueso [overflow-wrap:anywhere]"><span className="text-hueso/55">Seleccionado: </span>{value}</p> : null}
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
