import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { PhotoFrame } from "./photo-frame";
import { UnbrokenName } from "./unbroken-name";

/** Los textos llegan con formato. Lo que no se conozca se omite. */
export function VehicleCard({ href, photo, name, year, price, eyebrow, facts = [], format = "catalog" }: {
  href: string;
  photo?: ReactNode;
  name: string;
  year?: string;
  price: string;
  eyebrow?: string;
  facts?: string[];
  /** `editorial` (4:5) es solo para espacios como «En portada». */
  format?: "catalog" | "editorial";
}) {
  return (
    <article className="min-w-0">
      <Link href={href} className={cn("group block rounded-foto", focusRing, "focus-visible:outline-offset-4")}>
        <PhotoFrame className={format === "editorial" ? "aspect-[4/5]" : "aspect-[4/3]"}>{photo}</PhotoFrame>
        {eyebrow ? <p className="etiqueta mt-4 text-meta text-tabaco">{eyebrow}</p> : null}
        <h3 className={cn("text-nombre tracking-[-0.02em] text-hueso decoration-1 underline-offset-6 group-hover:underline", eyebrow ? "mt-1" : "mt-4")}>
          <UnbrokenName>{name}</UnbrokenName>
          {year ? <> <span className="acento-serif text-arena">{year}</span></> : null}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-nota text-arena">{facts.join(" · ")}</p>
          <p className="text-guia tabular-nums text-hueso">{price}</p>
        </div>
      </Link>
    </article>
  );
}
