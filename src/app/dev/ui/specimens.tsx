import Link from "next/link";
import { InventoryList, SpecSheet } from "@/components/patterns/dotted-list";
import { StickyPriceBar, VehicleHeader } from "@/components/patterns/vehicle-header";
import { VehicleCard } from "@/components/patterns/vehicle-card";
import { VehicleTimeline } from "@/components/patterns/vehicle-timeline";
import { VisitChecklist, type VisitChecklistItem } from "@/components/patterns/visit-checklist";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { formatMxn } from "@/lib/listing-display";
import type { TimelineEvent } from "@/lib/timeline";

type SampleCar = {
  id: string;
  caseName: string;
  brand: string;
  model: string;
  year: number;
  color?: string;
  price: number;
  location?: string;
  mileage?: string;
  facts: string[];
  photo: "landscape" | "portrait-dark" | "none";
  photoCount: number;
  checklist: VisitChecklistItem[];
  events: TimelineEvent[];
  specs: Array<{ label: string; value: string | null }>;
};

const fromOwner = "Según el propietario";
const missing = "El propietario no agregó este dato";

// Datos ficticios. Solo usan campos que ya existen en el anuncio o en la ficha enriquecida.
const cars: SampleCar[] = [
  {
    id: "completo", caseName: "Datos completos, foto horizontal",
    brand: "Mercedes-Benz", model: "380 SL", year: 1984, color: "champagne", price: 520000, location: "CDMX",
    mileage: "128,000 km", facts: ["128,000 km", "Automática", "3.8 L V8"], photo: "landscape", photoCount: 12,
    checklist: [
      { id: "defectos", state: "disclosed", text: "2 defectos declarados, con foto", source: fromOwner, href: "#detalle" },
      { id: "servicios", state: "declared", text: "Historial de servicio parcial, 3 registros", source: fromOwner, href: "#detalle" },
      { id: "documento", state: "declared", text: "Factura original", source: "Declarada por el propietario" },
    ],
    events: [
      { id: "1", year: 2008, mileageKm: 96500, text: "Llega con su dueño actual" },
      { id: "2", year: 2019, mileageKm: 119800, text: "Cadena de tiempo y tensores" },
      { id: "3", year: 2020, mileageKm: null, text: "Servicio de frenos" },
      { id: "4", year: 2025, mileageKm: 127300, text: "Lona del soft top nueva" },
    ],
    specs: [
      { label: "Motor", value: "3.8 L V8" }, { label: "Transmisión", value: "Automática" },
      { label: "Exterior", value: "Champagne" }, { label: "Interior", value: "Palomino" }, { label: "Dueños", value: "2" },
    ],
  },
  {
    id: "incompleto", caseName: "Datos incompletos, sin fotos",
    brand: "Nissan", model: "Tsuru", year: 1995, price: 92000, facts: [], photo: "none", photoCount: 0,
    checklist: [
      { id: "defectos", state: "unknown", text: "Sin información sobre defectos", source: missing },
      { id: "servicios", state: "unknown", text: "Sin información sobre servicios", source: missing },
      { id: "documento", state: "unknown", text: "Sin información sobre documentos", source: missing },
    ],
    events: [],
    specs: [
      { label: "Motor", value: null }, { label: "Transmisión", value: null },
      { label: "Exterior", value: null }, { label: "Interior", value: null }, { label: "Dueños", value: null },
    ],
  },
  {
    id: "oscuro", caseName: "Foto vertical y oscura, textos largos",
    brand: "Toyota", model: "Land Cruiser FJ62", year: 1989, color: "verde oscuro con franjas originales", price: 1465000,
    location: "San Pedro Garza García, N. L.", mileage: "231,000 km",
    facts: ["231,000 km", "Manual", "Tracción 4x4", "4.0 L, seis cilindros"], photo: "portrait-dark", photoCount: 20,
    checklist: [
      { id: "defectos", state: "disclosed", text: "1 defecto declarado, sin foto", source: fromOwner, href: "#detalle" },
      { id: "servicios", state: "declared", text: "Historial completo, según el propietario", source: "El propietario declara tener comprobante" },
      { id: "documento", state: "unknown", text: "Sin información sobre documentos", source: missing },
    ],
    events: [{ id: "1", year: 2021, mileageKm: 224000, text: "Reconstrucción del sistema de enfriamiento, con radiador, mangueras y bomba de agua nuevos" }],
    specs: [
      { label: "Motor", value: "4.0 L, seis cilindros en línea" }, { label: "Transmisión", value: "Manual de cinco velocidades" },
      { label: "Exterior", value: "Verde oscuro con franjas originales" }, { label: "Interior", value: "Gris" }, { label: "Dueños", value: null },
    ],
  },
];

const accentPhrase = (car: SampleCar) => [car.year, car.color].filter(Boolean).join(", ");

/** Ilustración para probar recortes. No sirve para evaluar el tratamiento de fotos reales. */
function SamplePhoto({ car }: { car: SampleCar }) {
  const dark = car.photo === "portrait-dark";
  const [width, height] = dark ? [800, 1200] : [1500, 1000];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`Ilustración de prueba: ${car.brand} ${car.model}`}
      className="absolute inset-0 size-full"
    >
      <rect width={width} height={height} fill={dark ? "#0b0c0c" : "#c9b391"} />
      <rect y={height * 0.64} width={width} height={height * 0.36} fill={dark ? "#141413" : "#8a7a66"} />
      <g transform={`translate(${width / 2} ${height * 0.63}) scale(${dark ? 0.74 : 1.2})`}>
        <path d="M-480 40 L-462 -55 L-240 -88 L-120 -180 L120 -180 L210 -92 L450 -66 L480 40 Z" fill={dark ? "#1b241f" : "#e3d3b4"} />
        <path d="M-195 -90 L-106 -160 L-6 -160 L-6 -90 Z M16 -160 L108 -160 L172 -90 L16 -90 Z" fill={dark ? "#090b0a" : "#3b3128"} />
        {[-300, 300].map((x) => (
          <g key={x}><circle cx={x} cy="42" r="76" fill="#0d0c0b" /><circle cx={x} cy="42" r="40" fill={dark ? "#4b4d4b" : "#d8d4cc"} /></g>
        ))}
      </g>
    </svg>
  );
}

const samplePhoto = (car: SampleCar) => (car.photo === "none" ? undefined : <SamplePhoto car={car} />);

export function CardSpecimens() {
  return (
    <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {cars.map((car) => (
        <VehicleCard
          key={car.id}
          href="#detalle"
          photo={samplePhoto(car)}
          name={`${car.brand} ${car.model}`}
          year={String(car.year)}
          price={formatMxn(car.price)}
          eyebrow={car.location}
          facts={[car.mileage ?? "Km sin información"]}
        />
      ))}
    </div>
  );
}

export function EditorialCardSpecimen() {
  const [car] = cars;
  return (
    <div className="max-w-sm">
      <VehicleCard
        format="editorial"
        href="#detalle"
        photo={samplePhoto(car)}
        name={`${car.brand} ${car.model}`}
        year={String(car.year)}
        price={formatMxn(car.price)}
        eyebrow="En portada"
        facts={car.mileage ? [car.mileage] : []}
      />
    </div>
  );
}

export function InventorySpecimen() {
  return (
    <InventoryList
      items={[
        ...cars.map((car) => ({
          id: car.id, href: "#detalle", name: `${car.brand} ${car.model}`, note: accentPhrase(car), price: formatMxn(car.price),
        })),
        { id: "mx5", href: "#detalle", name: "Mazda MX-5", note: "1994, edición limitada", price: formatMxn(385000) },
        { id: "sin-nota", href: "#detalle", name: "Volkswagen Golf GTI", price: formatMxn(178000) },
      ]}
    />
  );
}

export function DetailSpecimens() {
  return (
    <div className="grid justify-center gap-x-8 gap-y-16 sm:justify-start lg:grid-cols-[repeat(3,minmax(0,390px))]">
      {cars.map((car) => {
        const price = formatMxn(car.price);
        return (
          <div key={car.id} className="min-w-0 max-w-[390px]">
            <p className="mb-4 text-nota text-arena">{car.caseName}</p>
            {/* Sin overflow: recortar el marco desactivaría la barra fija. */}
            <article className="-mx-5 border-y border-linea pt-3 sm:mx-0 sm:border-x">
              <VehicleHeader
                headingLevel={3}
                photo={samplePhoto(car)}
                photoOrientation={car.photo === "portrait-dark" ? "portrait" : "landscape"}
                photoCount={car.photoCount}
                galleryAction={<Button>Ver galería</Button>}
                eyebrow={car.location}
                brand={car.brand}
                model={car.model}
                accent={accentPhrase(car)}
                price={price}
                facts={car.facts}
              />
              <div className="grid gap-11 px-5 py-11">
                <section>
                  <h4 className="titulo mb-3.5 text-titulo-s">Antes de ir a verlo</h4>
                  <VisitChecklist items={car.checklist} />
                </section>
                <section>
                  <h4 className="titulo mb-3.5 text-titulo-s">Bitácora</h4>
                  <VehicleTimeline events={car.events} />
                </section>
                <section>
                  <h4 className="titulo mb-3.5 text-titulo-s">La ficha</h4>
                  <SpecSheet items={car.specs} />
                </section>
              </div>
              <StickyPriceBar
                price={price}
                action={<Link href="#detalle" className={buttonVariants()}>Ver perfil del vendedor</Link>}
              />
            </article>
          </div>
        );
      })}
    </div>
  );
}
