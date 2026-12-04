import { Fragment } from "react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"']+/gi;
/** Puntuación que suele cerrar la frase y no la URL. */
const TRAILING = /[.,;:!?)\]}»”'"]+$/;

/** Divide texto libre en trozos de texto y URLs. El dominio se usa como etiqueta corta. */
export function splitLinks(text: string): Array<{ text: string } | { href: string; host: string }> {
  const parts: Array<{ text: string } | { href: string; host: string }> = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = match[0];
    const href = raw.replace(TRAILING, "");
    let host: string | null = null;
    try { host = new URL(href).hostname.replace(/^www\./, ""); } catch { host = null; }
    if (!host) continue;
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ href, host });
    last = start + href.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Texto del propietario con las URLs acortadas a su dominio («commons.wikimedia.org ↗»). */
export function LinkedText({ children }: { children: string }) {
  return splitLinks(children).map((part, index) => (
    <Fragment key={index}>
      {"href" in part
        ? <a href={part.href} target="_blank" rel="noopener noreferrer nofollow ugc" title={part.href}
          className={cn("whitespace-nowrap text-hueso underline decoration-hueso/40 decoration-1 underline-offset-4 hover:decoration-hueso", focusRing)}>
          {part.host}<span aria-hidden="true"> ↗</span><span className="sr-only"> (abre en otra pestaña)</span>
        </a>
        : part.text}
    </Fragment>
  ));
}
