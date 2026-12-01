import { Images } from "lucide-react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { formatMxn } from "@/lib/listing-display";

// Muestras para validar la dirección visual. Los componentes reales se harán en la Fase 2.
type SampleCar = {
  name: string;
  variant?: string;
  price: number;
  mileage?: number;
  transmission?: string;
  location?: string;
  photo: "landscape" | "portrait-dark" | "none";
  photoCount: number;
  declared: { flaws?: string; services?: string; document?: string };
};

export const sampleCars: SampleCar[] = [
  {
    name: "Mazda MX-5 1994", variant: "Edición limitada", price: 385000, mileage: 84000, transmission: "Manual",
    location: "Guadalajara, Jal.", photo: "landscape", photoCount: 9,
    declared: {
      flaws: "1 declarado",
      services: "Historial parcial, según el propietario",
      document: "Refactura, declarada por el propietario",
    },
  },
  {
    name: "Volkswagen Golf GTI 2012", variant: "Cinco puertas con techo panorámico", price: 267500, mileage: 126400,
    transmission: "Automática", location: "San Pedro Garza García, N. L.", photo: "portrait-dark", photoCount: 12,
    declared: { flaws: "3 declarados", services: "Historial completo, según el propietario" },
  },
  { name: "Nissan Tsuru 1995", price: 92000, photo: "none", photoCount: 0, declared: {} },
];

/** Evita que modelos como «MX-5» se partan en el guion. La fuente no incluye el guion U+2011. */
export function VehicleName({ name }: { name: string }) {
  return name.split(" ").map((word, index) => (
    <Fragment key={index}>
      {index ? " " : null}
      {word.includes("-") ? <span className="whitespace-nowrap">{word}</span> : word}
    </Fragment>
  ));
}

const formatKm = (value: number) => `${new Intl.NumberFormat("es-MX").format(value)} km`;

function SamplePhoto({ car, className }: { car: SampleCar; className: string }) {
  if (car.photo === "none") {
    return <div className={`grid place-items-center bg-linea text-grafito ${className}`}><p className="text-nota">Sin fotos por ahora</p></div>;
  }
  const dark = car.photo === "portrait-dark";
  const [width, height] = dark ? [800, 1200] : [1500, 1000];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`Ilustración de prueba: ${car.name}`}
      className={className}
    >
      <rect width={width} height={height} fill={dark ? "#11171d" : "#aebbc2"} />
      <rect y={height * 0.64} width={width} height={height * 0.36} fill={dark ? "#1c242b" : "#76838a"} />
      <g transform={`translate(${width / 2} ${height * 0.62}) scale(${dark ? 0.72 : 1.25})`}>
        <path d="M-480 40 L-455 -60 L-250 -105 L-130 -215 L150 -215 L285 -105 L445 -70 L480 40 Z" fill={dark ? "#28343e" : "#7c2430"} />
        <path d="M-205 -108 L-112 -190 L0 -190 L0 -108 Z M25 -190 L135 -190 L235 -108 L25 -108 Z" fill={dark ? "#0c1115" : "#26343d"} />
        <circle cx="-290" cy="45" r="82" fill="#101417" /><circle cx="-290" cy="45" r="42" fill="#9ba6ad" />
        <circle cx="300" cy="45" r="82" fill="#101417" /><circle cx="300" cy="45" r="42" fill="#9ba6ad" />
      </g>
    </svg>
  );
}

export function VehicleCardSpecimen({ car }: { car: SampleCar }) {
  const facts = [car.mileage === undefined ? "Kilometraje sin información" : formatKm(car.mileage), car.location].filter(Boolean);
  return (
    <article className="group min-w-0">
      <a
        href="#detalle"
        className="block focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-foco"
      >
        <SamplePhoto car={car} className="aspect-[4/3] w-full" />
        <h3 className="titulo mt-4 line-clamp-2 text-titulo-s underline-offset-4 group-hover:underline"><VehicleName name={car.name} /></h3>
        {car.variant ? <p className="text-grafito">{car.variant}</p> : null}
        <p className="mt-1 text-titulo-s font-bold tabular-nums">{formatMxn(car.price)}</p>
        <p className="mt-1 text-grafito tabular-nums">{facts.join(" · ")}</p>
      </a>
    </article>
  );
}

export function DetailHeaderSpecimen({ car }: { car: SampleCar }) {
  const facts = [car.mileage === undefined ? null : formatKm(car.mileage), car.transmission, car.location].filter(Boolean);
  const declared = [
    ["Defectos", car.declared.flaws],
    ["Servicios", car.declared.services],
    ["Documento", car.declared.document],
  ] as const;

  return (
    <article className="grid min-w-0 gap-6 lg:grid-cols-[2fr_1fr] lg:gap-10">
      <div className="relative -mx-5 sm:mx-0">
        <SamplePhoto car={car} className="aspect-[4/3] w-full sm:aspect-[3/2]" />
        {car.photoCount ? (
          <Button variant="inverse" className="absolute right-3 bottom-3">
            <Images aria-hidden="true" />Ver las {car.photoCount} fotos
          </Button>
        ) : null}
      </div>
      <div className="min-w-0">
        <h3 className="titulo text-titulo-l"><VehicleName name={car.name} /></h3>
        {car.variant ? <p className="mt-1 text-guia text-grafito">{car.variant}</p> : null}
        <p className="mt-4 text-titulo-m font-bold tabular-nums">{formatMxn(car.price)}</p>
        {facts.length ? <p className="mt-2 tabular-nums">{facts.join(" · ")}</p> : null}
        <p className="mt-4 text-grafito">Publicado por <strong className="text-tinta">@prueba_auto</strong></p>
        <Button className="mt-4 w-full">Ver perfil del vendedor</Button>

        <h4 className="titulo mt-8 text-titulo-s">Antes de ir a verlo</h4>
        <dl className="mt-3 divide-y divide-linea border-y border-linea">
          {declared.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-3 py-3">
              <dt className="text-grafito">{label}</dt>
              <dd className={value ? "font-semibold" : "text-grafito"}>{value ?? "Sin información"}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}
