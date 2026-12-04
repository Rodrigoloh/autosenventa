import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { BODY_STYLES } from "@/lib/listing-validation";
import { BUDGET_RANGES, ERA_RANGES, marketplaceHref, type MarketplaceFilters, type MarketplaceOrder } from "@/lib/marketplace-filters";
import { cn } from "@/lib/utils";

const ORDERS: Array<{ key: MarketplaceOrder; label: string }> = [
  { key: "newest", label: "Recientes" },
  { key: "price-asc", label: "Precio: menor a mayor" },
  { key: "price-desc", label: "Precio: mayor a menor" },
  { key: "mileage", label: "Kilometraje" },
];

const legend = "etiqueta mb-2.5 text-meta text-tabaco";
const select = "h-10 w-full rounded-[0.625rem] border border-hueso/14 bg-carbon px-3 text-nota text-hueso";

function Choices({ name, label, value, options }: { name: string; label: string; value: string; options: ReadonlyArray<{ key: string; label: string }> }) {
  return (
    <fieldset>
      <legend className={legend}>{label}</legend>
      <div className="grid gap-0.5">
        {[{ key: "", label: "Todos" }, ...options].map((option) => (
          <label key={option.key || "todos"} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[0.5rem] px-2 text-nota text-arena hover:text-hueso has-checked:text-hueso">
            <input type="radio" name={name} value={option.key} defaultChecked={value === option.key} className="size-3.5 accent-[var(--color-acento)]" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Columna de filtros de escritorio. Transmisión y ubicación con radio se agregan cuando existan en el
 * contrato de filtros (BR-17 hoy no los incluye).
 */
export function DesktopFilters({ filters, brands, models }: { filters: MarketplaceFilters; brands: string[]; models: string[] }) {
  return (
    <form action="/autos" aria-label="Filtros" className="hidden self-start lg:sticky lg:top-24 lg:grid lg:gap-7">
      {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
      {filters.order !== "newest" ? <input type="hidden" name="orden" value={filters.order} /> : null}
      <p className="titulo text-titulo-xs">Filtros</p>
      <label className="grid">
        <span className={legend}>Marca</span>
        <select name="marca" defaultValue={filters.brand} className={select}><option value="">Todas</option>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select>
      </label>
      <label className="grid">
        <span className={legend}>Modelo</span>
        <select name="modelo" defaultValue={filters.model} className={select}><option value="">Todos</option>{models.map((model) => <option key={model}>{model}</option>)}</select>
      </label>
      <Choices name="presupuesto" label="Precio" value={filters.budget} options={BUDGET_RANGES} />
      <Choices name="epoca" label="Época" value={filters.era} options={ERA_RANGES} />
      <Choices name="estilo" label="Estilo" value={filters.style} options={BODY_STYLES.map((style) => ({ key: style, label: style }))} />
      <button className={cn("h-11 rounded-full bg-hueso text-nota font-medium text-noche hover:bg-hueso/90", focusRing)}>Aplicar filtros</button>
    </form>
  );
}

/** Barra de resultados: «N autos», chips de filtros activos (se quitan con un toque) y «Ordenar por». */
export function ResultsBar({ filters, total }: { filters: MarketplaceFilters; total: number }) {
  const without = (patch: Partial<MarketplaceFilters>) => marketplaceHref({ ...filters, ...patch }, 1);
  const chips = [
    filters.q && { label: `«${filters.q}»`, href: without({ q: "" }) },
    filters.brand && { label: filters.brand, href: without({ brand: "", model: "" }) },
    filters.model && { label: filters.model, href: without({ model: "" }) },
    filters.budget && { label: BUDGET_RANGES.find((range) => range.key === filters.budget)?.label ?? filters.budget, href: without({ budget: "" }) },
    filters.era && { label: ERA_RANGES.find((range) => range.key === filters.era)?.label ?? filters.era, href: without({ era: "" }) },
    filters.style && { label: filters.style, href: without({ style: "" }) },
  ].filter((chip): chip is { label: string; href: string } => Boolean(chip));
  const current = ORDERS.find((order) => order.key === filters.order) ?? ORDERS[0];

  return (
    <div className="hidden flex-wrap items-center gap-x-4 gap-y-3 border-b border-linea pb-4 lg:flex">
      <p className="titulo text-titulo-xs">{total} {total === 1 ? "auto" : "autos"}</p>
      {chips.length ? (
        <ul aria-label="Filtros activos" className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <li key={chip.label}>
              <Link href={chip.href} aria-label={`Quitar filtro ${chip.label}`}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border border-hueso/16 pr-2.5 pl-3.5 text-nota text-hueso hover:border-hueso/40", focusRing)}>
                {chip.label}<X className="size-3.5 text-tabaco" aria-hidden="true" />
              </Link>
            </li>
          ))}
          {chips.length > 1 ? <li><Link href="/autos" className={cn("inline-flex h-8 items-center px-2 text-nota text-arena underline-offset-4 hover:underline", focusRing)}>Quitar todos</Link></li> : null}
        </ul>
      ) : null}
      <details className="group relative ml-auto">
        <summary className={cn("flex h-9 cursor-pointer list-none items-center gap-2 rounded-full border border-hueso/14 px-4 text-nota text-arena hover:text-hueso [&::-webkit-details-marker]:hidden", focusRing)}>
          Ordenar por: <span className="text-hueso">{current.label}</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-[0.875rem] border border-hueso/10 bg-tarjeta py-1.5 shadow-[0_18px_40px_rgb(0_0_0/0.5)]">
          {ORDERS.map((order) => (
            <li key={order.key}>
              <Link href={marketplaceHref({ ...filters, order: order.key }, 1)} aria-current={order.key === filters.order ? "true" : undefined}
                className={cn("block px-4 py-2.5 text-nota", order.key === filters.order ? "bg-hueso/8 text-hueso" : "text-arena hover:text-hueso", focusRing)}>
                {order.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
