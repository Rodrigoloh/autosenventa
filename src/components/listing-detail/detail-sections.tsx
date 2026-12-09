/* eslint-disable @next/next/no-img-element -- las fotografías usan URLs privadas firmadas y efímeras */
import Link from "next/link";
import type { ReactNode } from "react";
import { SpecSheet } from "@/components/patterns/dotted-list";
import { LinkedText } from "@/components/patterns/linked-text";
import { VehicleTimeline } from "@/components/patterns/vehicle-timeline";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import type { ListingDetail, OwnerText } from "@/lib/listing-detail";
import { cn } from "@/lib/utils";
import { OpenPhotoButton } from "./open-photo-button";
import { SafetyLink } from "./safety-link";
import type { LightboxPhoto } from "./photo-lightbox";

const MOSAIC_LIMIT = 6;
const formatKm = (value: number) => `${new Intl.NumberFormat("es-MX").format(value)} km`;

export function DetailSection({ id, title, children, className }: { id?: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-titulo` : undefined} className={cn("scroll-mt-6", className)}>
      <h2 id={id ? `${id}-titulo` : undefined} className="titulo mb-5 text-titulo-s">{title}</h2>
      {children}
    </section>
  );
}

function SubTitle({ children }: { children: ReactNode }) {
  return <h3 className="etiqueta mb-3 text-meta text-tabaco">{children}</h3>;
}

/** Texto libre del propietario. Va después de lo estructurado y nunca lo reemplaza. */
export function OwnerWords({ items, title = "En palabras del propietario" }: { items: OwnerText[]; title?: string | null }) {
  if (!items.length) return null;
  return (
    <div className="mt-8">
      {title ? <h3 className="acento-serif mb-4 text-nombre text-arena">{title}</h3> : null}
      <div className="grid gap-6">
        {items.map((item) => (
          <div key={item.label}>
            <h4 className="etiqueta mb-2 text-meta text-tabaco">{item.label}</h4>
            <p className="max-w-[65ch] whitespace-pre-wrap text-arena"><LinkedText>{item.body}</LinkedText></p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Mosaico sin la portada. Se omite si solo hay una foto. */
export function GallerySection({ photos }: { photos: LightboxPhoto[] }) {
  const rest = photos.slice(1);
  if (!rest.length) return null;
  const shown = rest.slice(0, MOSAIC_LIMIT);
  const hidden = rest.length - shown.length;
  return (
    <DetailSection id="galeria" title="Galería">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((photo, index) => {
          const number = index + 2;
          const more = hidden > 0 && index === shown.length - 1;
          return (
            <li key={photo.id}>
              <OpenPhotoButton
                photoId={photo.id}
                // «Ver foto» queda reservado para los defectos.
                aria-label={more ? `Abrir fotografía ${number} y ${hidden} más` : `Abrir fotografía ${number}`}
                className={cn("group relative block aspect-[4/3] w-full overflow-hidden rounded-foto bg-grafito", focusRing)}
              >
                <img src={photo.signedUrl} alt="" width={photo.width} height={photo.height} loading="lazy" decoding="async" className="size-full object-cover transition-opacity duration-200 group-hover:opacity-85" />
                {more ? <span aria-hidden="true" className="etiqueta absolute right-2 bottom-2 rounded-full bg-noche/90 px-3 py-1.5 text-dato">+{hidden}</span> : null}
              </OpenPhotoButton>
            </li>
          );
        })}
      </ol>
    </DetailSection>
  );
}

export function VideosSection({ videos }: { videos: ListingDetail["videos"] }) {
  if (!videos.length) return null;
  return (
    <DetailSection title="Videos">
      <div className="grid gap-4 sm:grid-cols-2">
        {videos.map((video) => video.uploaded ? (
          <video key={video.id} src={video.embed} aria-label={video.title} controls preload="metadata" className="aspect-video w-full rounded-foto" />
        ) : (
          <iframe key={video.id} src={video.embed} title={video.title} loading="lazy" allow="fullscreen; picture-in-picture" className="aspect-video w-full rounded-foto border border-linea bg-grafito" />
        ))}
      </div>
    </DetailSection>
  );
}

export function StorySection({ detail }: { detail: ListingDetail }) {
  if (!detail.story && !detail.storyExtras.length) return null;
  return (
    <DetailSection id="historia" title="Su historia">
      {detail.story ? <p className="max-w-[65ch] whitespace-pre-wrap text-guia leading-relaxed text-hueso"><LinkedText>{detail.story}</LinkedText></p> : null}
      <OwnerWords items={detail.storyExtras} title={null} />
    </DetailSection>
  );
}

export function TimelineSection({ detail }: { detail: ListingDetail }) {
  if (!detail.timeline.length && !detail.undatedServices.length && !detail.maintenanceWords.length) return null;
  return (
    <DetailSection id="bitacora" title="Bitácora">
      {detail.timeline.length ? <VehicleTimeline events={detail.timeline} /> : null}
      {detail.undatedServices.length ? (
        <div className={detail.timeline.length ? "mt-8" : undefined}>
          <SubTitle>Servicios sin fecha</SubTitle>
          <ul className="grid gap-3 border-t border-linea pt-3">
            {detail.undatedServices.map((record) => (
              <li key={record.id}>
                <p>{record.description}</p>
                <p className="text-nota text-tabaco">
                  {[record.mileage_km === null ? "Km sin información" : formatKm(record.mileage_km), record.document_available ? "El propietario declara tener comprobante" : null].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <OwnerWords items={detail.maintenanceWords} />
    </DetailSection>
  );
}

export function KnowSection({ detail, photos }: { detail: ListingDetail; photos: LightboxPhoto[] }) {
  if (!detail.flaws.length && !detail.modifications.length && !detail.knowWords.length) return null;
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  return (
    <DetailSection id="lo-que-debes-saber" title="Lo que debes saber">
      {detail.flaws.length ? (
        <ul className="grid gap-8">
          {detail.flaws.map((flaw) => {
            const photo = flaw.photo_id ? byId.get(flaw.photo_id) : undefined;
            return (
              <li key={flaw.id} className={cn("grid gap-4", photo && "sm:grid-cols-[minmax(0,14rem)_1fr]")}>
                {photo ? (
                  <OpenPhotoButton
                    photoId={photo.id}
                    aria-label={`Ver foto del defecto: ${flaw.title}`}
                    className={cn("group relative block aspect-[4/3] w-full overflow-hidden rounded-foto bg-grafito", focusRing)}
                  >
                    <img src={photo.signedUrl} alt="" width={photo.width} height={photo.height} loading="lazy" decoding="async" className="size-full object-cover" />
                    <span aria-hidden="true" className="etiqueta absolute bottom-2 left-2 rounded-full bg-noche/90 px-3 py-1.5 text-dato">Ver foto</span>
                  </OpenPhotoButton>
                ) : null}
                <div className="min-w-0">
                  <p className="etiqueta flex items-center gap-2 text-meta text-tabaco">
                    <span aria-hidden="true" className="size-2 rounded-full bg-acento" />{flaw.kicker}
                  </p>
                  <h3 className="mt-2 text-nombre tracking-[-0.02em]">{flaw.title}</h3>
                  <p className="mt-1.5 max-w-[65ch] text-arena"><LinkedText>{flaw.description}</LinkedText></p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {detail.modifications.length ? (
        <div className={detail.flaws.length ? "mt-10" : undefined}>
          <h3 className="mb-3 text-nombre tracking-[-0.02em]">Modificaciones</h3>
          <ul className="border-t border-hueso">
            {detail.modifications.map((item) => (
              <li key={item.id} className="border-b border-linea py-3.5">
                <p className="etiqueta text-meta text-tabaco">{item.categoryLabel}</p>
                <p className="mt-1">{item.name}</p>
                {item.description ? <p className="text-nota text-arena">{item.description}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <OwnerWords items={detail.knowWords} />
    </DetailSection>
  );
}

function PlainList({ title, items, first = false }: { title: string; items: Array<{ id: string; name: string; description?: string | null }>; first?: boolean }) {
  if (!items.length) return null;
  return (
    <div className={first ? undefined : "mt-10"}>
      <h3 className="mb-3 text-nombre tracking-[-0.02em]">{title}</h3>
      <ul className="grid gap-x-8 border-t border-hueso sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id} className="border-b border-linea py-3">
            <p>{item.name}</p>
            {item.description ? <p className="text-nota text-arena">{item.description}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

const hasRows = (items: ListingDetail["specs"]) => items.some((item) => item.value?.trim());

export function SpecSection({ detail }: { detail: ListingDetail }) {
  if (!hasRows(detail.specs)) return null;
  return <DetailSection id="ficha" title="La ficha"><SpecSheet items={detail.specs} /></DetailSection>;
}

/** Documentos, servicio y lo que se entrega con el auto. */
export function PapersSection({ detail }: { detail: ListingDetail }) {
  const papers = hasRows(detail.papers);
  if (!papers && !detail.equipment.length && !detail.includedItems.length) return null;
  return (
    <DetailSection id="papeles" title="Papeles y extras">
      {papers ? <SpecSheet items={detail.papers} /> : null}
      <PlainList title="Equipamiento" items={detail.equipment} first={!papers} />
      <PlainList title="Incluido en la venta" items={detail.includedItems} first={!papers && !detail.equipment.length} />
    </DetailSection>
  );
}

/** `primary`: en la columna de escritorio el enlace es el llamado principal. */
/** `founder`: insignia «Vendedor fundador» (BR-24), antetítulo naranja en DM Mono. */
export function SellerCard({ seller, primary = false, founder = false }: { seller: ListingDetail["seller"]; primary?: boolean; founder?: boolean }) {
  const href = `/u/${seller.username}`;
  return (
    <div>
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true" className="etiqueta grid size-11 shrink-0 place-items-center rounded-full border border-linea-fuerte bg-carbon text-dato">
          {seller.username.slice(0, 2)}
        </span>
        <div className="min-w-0">
          {founder ? <p className="antetitulo mb-1 text-acento">Vendedor fundador</p> : null}
          {primary
            ? <p className="truncate">@{seller.username}</p>
            : <Link href={href} className={cn("truncate decoration-1 underline-offset-6 hover:underline", focusRing)}>@{seller.username}</Link>}
          {seller.line ? <p className="text-nota text-tabaco">{seller.line}</p> : null}
        </div>
      </div>
      {primary ? <Link href={href} className={cn(buttonVariants(), "mt-5 w-full")}>Ver perfil del vendedor</Link> : null}
      <SafetyLink className={primary ? "mt-3 justify-center" : "mt-4"} />
    </div>
  );
}
