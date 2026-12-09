/* eslint-disable @next/next/no-img-element -- fotos privadas firmadas y efímeras */
import type { ReactNode } from "react";
import { PART_LABEL, type PartCategory } from "@/lib/br28-draft";
import type { PrivateListingPhoto } from "@/lib/listing-media";
import { richFieldLabel, richValueLabel } from "@/lib/listing-labels";

/**
 * Ficha legible para la revisión de staff (Cromo oscura, texto AA): los campos con dato en una rejilla; los vacíos,
 * juntos en una sola línea «Sin datos: …». Nada de «Orden 0», «Nombre: Otro» ni «Sin especificar» repetido.
 */
export type Campo = readonly [label: string, value: ReactNode];

const vacio = (value: ReactNode) => value === null || value === undefined || value === "" || value === "Sin especificar" || (Array.isArray(value) && !value.length);

export function Datos({ campos, columnas = true }: { campos: readonly Campo[]; columnas?: boolean }) {
  const llenos = campos.filter(([, value]) => !vacio(value));
  const vacios = campos.filter(([, value]) => vacio(value)).map(([label]) => label);
  return (
    <>
      {llenos.length ? (
        <dl className={columnas ? "grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3" : "grid"}>
          {llenos.map(([label, value]) => (
            <div key={label} className="border-t border-linea py-3">
              <dt className="etiqueta text-meta text-arena">{label}</dt>
              <dd className="mt-1 whitespace-pre-wrap text-cuerpo text-hueso">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {vacios.length ? <p className="mt-3 text-nota text-arena"><span className="font-medium text-hueso">Sin datos:</span> {vacios.join(", ")}.</p> : null}
    </>
  );
}

/** Columnas de una fila de BR-28 que no son datos para staff. */
const INTERNAS = new Set(["id", "listing_id", "storage_path", "created_at", "updated_at", "sort_order"]);
export function camposDeFila(row: Record<string, unknown> | null | undefined, omitir: string[] = []): Campo[] {
  if (!row) return [];
  return Object.entries(row).filter(([key]) => !INTERNAS.has(key) && !omitir.includes(key)).map(([key, value]) => [richFieldLabel(key), vacio(value as ReactNode) ? null : richValueLabel(key, value)]);
}

export function Chips({ items }: { items: string[] }) {
  if (!items.length) return <p className="mt-2 text-nota text-arena">Sin datos.</p>;
  return <ul className="mt-3 flex flex-wrap gap-2">{items.map((item) => <li key={item} className="rounded-full border border-linea-fuerte bg-tarjeta px-3 py-1.5 text-nota text-hueso">{item}</li>)}</ul>;
}

type Parte = { id: string; description?: string | null; category?: string | null; name?: string | null; title?: string | null; photo_id?: string | null };

type FotoDetalle = { flaw_id: string | null; modification_id: string | null; media_id: string };

/** Defectos o modificaciones: descripción y tipo, con sus fotos (hasta 4, `listing_detail_photos`). */
export function Partes({ items, tipo, photos, detailPhotos = [] }: { items: Parte[]; tipo: "flaw" | "modification"; photos: PrivateListingPhoto[]; detailPhotos?: FotoDetalle[] }) {
  if (!items.length) return <p className="mt-2 text-nota text-arena">Sin datos.</p>;
  return (
    <ul className="mt-3 grid gap-2">
      {items.map((item) => {
        const traducida = richValueLabel("category", item.category, tipo);
        const categoria = traducida === item.category && item.category in PART_LABEL ? PART_LABEL[item.category as PartCategory] : traducida;
        const nombre = item.name ?? item.title;
        const texto = [nombre && nombre !== categoria && nombre !== "Otro" && !Object.values(PART_LABEL).includes(nombre) ? nombre : "", item.description ?? ""].filter(Boolean).join(". ");
        const ids = detailPhotos.filter((row) => (tipo === "flaw" ? row.flaw_id : row.modification_id) === item.id).map((row) => row.media_id);
        const fotos = (ids.length ? ids : item.photo_id ? [item.photo_id] : []).map((id) => photos.find((photo) => photo.id === id)?.signedUrl).filter((url): url is string => Boolean(url));
        return (
          <li key={item.id} className="flex flex-wrap gap-3 rounded-[0.75rem] border border-linea bg-tarjeta p-3.5">
            {fotos.length ? <div className="flex shrink-0 gap-1.5">{fotos.map((foto, n) => <a key={foto} href={foto} target="_blank" rel="noopener noreferrer"><img src={foto} alt={`Foto ${n + 1}: ${texto || categoria}`} className="size-16 rounded-md object-cover" /></a>)}</div> : null}
            <div className="min-w-0">
              <p className="text-cuerpo text-hueso">{texto || "Sin descripción"}</p>
              {categoria !== "Sin especificar" ? <p className="etiqueta mt-1 text-meta text-arena">{categoria}</p> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h3 className="text-cuerpo font-medium text-hueso">{titulo}</h3>
      {children}
    </section>
  );
}
