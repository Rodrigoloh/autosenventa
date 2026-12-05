"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { getSuggestions } from "@/app/autos/filter-actions";
import { focusRing } from "@/components/ui/styles";
import { SUGGEST_MAX, SUGGEST_MIN_CHARS, suggestionHref, type Suggestion, type SuggestFn } from "@/lib/search-suggestions";
import { cn } from "@/lib/utils";

/**
 * Buscador único (combobox). Desde 2 caracteres pide sugerencias de marca y modelo (hasta 8) y
 * cada una lleva al catálogo filtrado. Enter sin sugerencia activa busca el texto libre en /autos.
 */
export function SearchBox({ suggest = getSuggestions, className, defaultValue = "" }: { suggest?: SuggestFn | null; className?: string; defaultValue?: string }) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-lista`;
  const [query, setQuery] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (!suggest || q.length < SUGGEST_MIN_CHARS) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = (await suggest(q)).slice(0, SUGGEST_MAX);
        if (!cancelled) { setItems(result); setActive(-1); }
      } catch { if (!cancelled) setItems([]); }
    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, suggest]);

  useEffect(() => {
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const visible = open && query.trim().length >= SUGGEST_MIN_CHARS ? items : [];
  const go = (suggestion: Suggestion) => { setOpen(false); router.push(suggestionHref(suggestion)); };

  return (
    <form ref={root} action="/autos" role="search" className={cn("relative", className)}
      onSubmit={(event) => {
        if (active >= 0 && visible[active]) { event.preventDefault(); go(visible[active]); }
      }}>
      <label htmlFor={`${id}-campo`} className="sr-only">Buscar autos</label>
      <div className="flex h-10 items-center rounded-full border border-hueso/14 bg-carbon pr-1 pl-4 focus-within:border-hueso/40">
        <Search className="size-4 shrink-0 text-arena" aria-hidden="true" />
        <input id={`${id}-campo`} name="q" type="search" autoComplete="off" value={query} placeholder="Marca, modelo o palabra clave"
          role="combobox" aria-expanded={visible.length > 0} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={active >= 0 && visible[active] ? `${listId}-${active}` : undefined}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && visible.length) { event.preventDefault(); setActive((i) => (i + 1) % visible.length); }
            if (event.key === "ArrowUp" && visible.length) { event.preventDefault(); setActive((i) => (i <= 0 ? visible.length - 1 : i - 1)); }
            if (event.key === "Escape") { setOpen(false); setActive(-1); }
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-nota text-hueso outline-none placeholder:text-tabaco [&::-webkit-search-cancel-button]:hidden" />
        <button type="submit" aria-label="Buscar" className={cn("grid size-8 shrink-0 place-items-center rounded-full text-arena hover:text-hueso", focusRing)}>
          <Search className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <ul id={listId} role="listbox" aria-label="Sugerencias" hidden={!visible.length}
        className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-[0.875rem] border border-hueso/10 bg-tarjeta py-1.5 shadow-[0_18px_40px_rgb(0_0_0/0.5)]">
        {visible.map((item, index) => (
          <li key={`${item.kind}-${item.id}`} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
            <Link href={suggestionHref(item)} tabIndex={-1} onClick={() => setOpen(false)} onPointerEnter={() => setActive(index)}
              className={cn("flex items-baseline justify-between gap-3 px-4 py-2.5 text-nota", index === active ? "bg-hueso/8 text-hueso" : "text-arena")}>
              <span className="min-w-0 truncate">{item.kind === "model" ? <><span className="text-tabaco">{item.brand.label} </span>{item.label}</> : item.label}</span>
              <span className="etiqueta shrink-0 text-meta text-tabaco">{item.kind === "brand" ? "Marca" : "Modelo"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </form>
  );
}
