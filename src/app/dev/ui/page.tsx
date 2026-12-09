import type { Metadata } from "next";
import { CircleCheck, Clock, Lock, SearchX, TriangleAlert } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isDevUiEnabled } from "@/lib/dev-ui";
import { DrvnIcon, DrvnLockup, DrvnLogo, DrvnWordmark } from "@/components/patterns/drvn-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { NavIndicator } from "@/components/bottom-nav";
import { ExploreLevels } from "@/components/home-mobile/explore-levels";
import { mockExploreCounts } from "@/lib/explore-counts";
import { ContactDemo, DialogDemo, PendingDemo, TabsDemo, ToastDemo } from "./demos";
import { SearchDemo } from "./search-demo";
import { ContentStatus } from "./content-status";
import { CardSpecimens, DetailSpecimens, EditorialCardSpecimen, InventorySpecimen } from "./specimens";

// Se evalúa en cada solicitud: una vista previa promovida a Production no debe conservar la página.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sistema de diseño", robots: { index: false, follow: false } };

const colors = [
  ["noche", "#12110F", "Fondo de la app"], ["carbon", "#1C1A17", "Paneles y campos"],
  ["grafito", "#24221E", "Marcadores de foto"], ["linea", "#2A2824", "Divisores"],
  ["linea-fuerte", "#3A3732", "Botones secundarios"], ["punteado", "#4A4640", "Listas y fichas"],
  ["borde-control", "#7A7368", "Borde de campos, 3:1"], ["hueso", "#ECE6DA", "Texto y botón primario"],
  ["arena", "#B8B0A3", "Texto secundario"], ["tabaco", "#8C857A", "Metadatos"],
  ["acento", "#EC8340", "Único acento"], ["exito", "#A3C29F", "Acción completada"],
  ["aviso", "#DDBB78", "Requiere atención"], ["peligro", "#F0958A", "Errores y borrado"],
] as const;

const typeScale = [
  ["titulo text-modelo sm:text-portada", "Portada, 64 / 92 px", <>Autos con historia <span className="acento-serif text-acento">bien contada.</span></>],
  ["titulo text-titulo-m sm:text-titulo-xl", "Título XL, 40 / 56 px", "Recién estacionados"],
  ["titulo text-titulo-m sm:text-titulo-l", "Título L, 40 / 48 px", <>Todo a la vista, <span className="acento-serif">con precio.</span></>],
  ["titulo text-titulo-s", "Sección, 30 px", "Lo que debes saber"],
  ["precio text-precio", "Precio, 36 px", "$520,000"],
  ["text-nombre tracking-[-0.02em]", "Nombre, 22 px", <>Mercedes-Benz 300 E <span className="acento-serif text-arena">1991</span></>],
  ["text-guia", "Guía, 19 px", "Grieta en el tablero, típica del modelo"],
  ["text-cuerpo", "Cuerpo, 16 px", "Conserva el radio Becker original. Pingüino, año: áéíóú ñ ü ¿? ¡! «»"],
  ["text-nota text-tabaco", "Nota, 14 px", "Declarado por el propietario"],
  ["etiqueta text-dato text-arena", "Dato, 12 px", "128,000 km · 3.8 L V8 · Automática"],
  ["etiqueta text-meta text-tabaco", "Metadato, 11 px", "CDMX · Hace 3 días"],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="grid min-w-0 gap-6 border-t border-linea py-12">
      <h2 id={`${id}-titulo`} className="titulo text-titulo-s sm:text-titulo-m">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  // Ver isDevUiEnabled: local, o Preview con DRVN_ENABLE_DEV_UI=true. Nunca en Production.
  if (!isDevUiEnabled()) notFound();

  return (
    <main className="flex-1 scheme-dark bg-noche text-cuerpo text-hueso">
      <div className="mx-auto w-full max-w-7xl px-5 py-10 lg:px-12">
        <DrvnLogo />
        <h1 className="titulo mt-8 text-titulo-l sm:text-titulo-xl">Cromo</h1>
        <p className="mt-3 mb-10 max-w-[60ch] text-guia text-arena">
          Sistema de diseño de DRVN. Los autos y usuarios son ficticios, y las fotos son ilustraciones.
        </p>

        <Section id="logo" title="Logo">
          <div className="grid gap-10">
            <div className="grid items-end gap-8 sm:grid-cols-3">
              {/* Área de respeto: un remache de distancia (unos 9 a escala 116: ≈ 5 px a 64 px) alrededor. */}
              {[
                ["Lockup", "Escritorio. Mínimo 32 px de alto.", <DrvnLockup key="l" className="h-16" />],
                ["Ícono", "Móvil y espacios cuadrados. Mínimo 24 px.", <DrvnIcon key="i" className="h-16" />],
                ["Logotipo", "Cuando la placa no cabe. Mínimo 12 px de alto.", <DrvnWordmark key="w" className="h-6" />],
              ].map(([name, use, mark]) => (
                <figure key={name as string} className="grid gap-3">
                  <div className="w-fit p-[5px] outline-1 outline-dashed outline-punteado">{mark}</div>
                  <figcaption><span className="block">{name}</span><span className="text-nota text-arena">{use}</span></figcaption>
                </figure>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-6 text-hueso">
              <DrvnLockup className="h-8" /><DrvnIcon className="h-6" /><DrvnWordmark className="h-3" />
              <p className="text-nota text-arena">Tamaños mínimos. El contorno punteado de arriba marca el área de respeto: un remache.</p>
            </div>
            <div className="flex flex-wrap items-end gap-6">
              {[16, 32, 48].map((size) => (
                <figure key={size} className="grid justify-items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- muestra el archivo real del favicon */}
                  <img src="/icon.svg" alt="" width={size} height={size} />
                  <figcaption className="etiqueta text-meta text-tabaco">{size} px</figcaption>
                </figure>
              ))}
              <p className="text-nota text-arena">Favicon: placa sólida; noche en tema claro y hueso en oscuro. A 16 px solo se reconoce la placa.</p>
            </div>
          </div>
        </Section>

        <Section id="color" title="Color">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-7">
            {colors.map(([name, hex, use]) => (
              <li key={name} className="min-w-0">
                <div className="h-16 rounded-foto border border-linea-fuerte" style={{ backgroundColor: `var(--color-${name})` }} />
                <p className="mt-2 font-medium wrap-break-word">{name}</p>
                <p className="text-nota text-arena">{hex}<br />{use}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="tipografia" title="Tipografía">
          <div className="grid gap-6">
            {typeScale.map(([className, label, sample]) => (
              <div key={label} className="grid min-w-0 gap-1 sm:grid-cols-[11rem_1fr] sm:items-baseline sm:gap-6">
                <p className="text-nota text-tabaco">{label}</p>
                <p className={`min-w-0 wrap-break-word ${className}`}>{sample}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="botones" title="Button">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Vende tu auto</Button>
            <Button variant="secondary">Ver eventos</Button>
            <Button variant="ghost">Cancelar</Button>
            <Button variant="danger">Eliminar borrador</Button>
            <Button variant="accent" size="lg">Cuenta la historia de tu auto</Button>
            <Button disabled>No disponible</Button>
            <PendingDemo />
          </div>
        </Section>

        <Section id="campos" title="Input, Select y Textarea">
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Precio en MXN" hint="Escribe solo el número, sin centavos." required>
              <Input name="demo-price" inputMode="numeric" placeholder="385000" />
            </Field>
            <Field label="Kilometraje" hint="Como aparece en el tablero." error="Escribe un número de 0 en adelante.">
              <Input name="demo-mileage" inputMode="numeric" defaultValue="-20" />
            </Field>
            <Field label="Transmisión">
              <Select name="demo-transmission" defaultValue="">
                <option value="">Elige una opción</option><option>Manual</option><option>Automática</option>
              </Select>
            </Field>
            <Field label="Ciudad" hint="No se puede cambiar durante la revisión.">
              <Input name="demo-city" defaultValue="Guadalajara" disabled />
            </Field>
            <Field label="¿Qué detalles tiene?" hint="Cuéntalos con claridad. Así, quien lo vea sabrá qué esperar." className="sm:col-span-2">
              <Textarea name="demo-flaws" />
            </Field>
          </div>
        </Section>

        <Section id="etiquetas" title="Badge">
          <div className="flex flex-wrap gap-3">
            <Badge>Borrador</Badge>
            <Badge tone="success"><CircleCheck aria-hidden="true" />Publicado</Badge>
            <Badge tone="warning"><Clock aria-hidden="true" />Cambios solicitados</Badge>
            <Badge tone="danger"><TriangleAlert aria-hidden="true" />Rechazado</Badge>
          </div>
        </Section>

        <Section id="avisos" title="Notice">
          <div className="grid gap-4 sm:grid-cols-2">
            <Notice title="Tu borrador es privado">Solo tú puedes verlo hasta que lo envíes.</Notice>
            <Notice tone="success" title="Guardamos tus cambios" />
            <Notice tone="warning" title="Te faltan 3 fotos">Necesitas al menos 6 para enviar el anuncio.</Notice>
            <Notice tone="danger" title="No pudimos guardar">Revisa tu conexión e inténtalo de nuevo.</Notice>
          </div>
        </Section>

        <Section id="tarjeta" title="Card">
          <Card className="max-w-lg">
            <h3 className="titulo text-titulo-xs">Antes de enviar</h3>
            <p className="mt-2 text-arena">Revisa que las fotos y los datos correspondan a tu auto.</p>
            <Button className="mt-5">Revisar anuncio</Button>
          </Card>
        </Section>

        <Section id="dialogos" title="Modal y Sheet"><DialogDemo /></Section>
        <Section id="pestanas" title="Tabs"><TabsDemo /></Section>
        <Section id="toasts" title="Toast"><ToastDemo /></Section>

        <Section id="carga" title="Skeleton">
          <SkeletonGroup label="Cargando autos…" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item}>
                <Skeleton className="aspect-[4/3]" />
                <Skeleton className="mt-4 h-7 w-3/4" /><Skeleton className="mt-2 h-7 w-1/3" /><Skeleton className="mt-2 h-5 w-2/3" />
              </div>
            ))}
          </SkeletonGroup>
        </Section>

        <Section id="estados" title="EmptyState">
          <div className="grid gap-x-8 md:grid-cols-3">
            <EmptyState headingLevel={3} icon={<SearchX />} title="No encontramos autos con esos filtros" description="Prueba con menos opciones." actions={<Button variant="secondary">Limpiar filtros</Button>} />
            <EmptyState headingLevel={3} icon={<TriangleAlert />} title="No pudimos cargar los autos" description="Revisa tu conexión e inténtalo de nuevo." actions={<Button variant="secondary">Reintentar</Button>} />
            <EmptyState headingLevel={3} icon={<Lock />} title="No tienes acceso a esta página" description="Entra con una cuenta que tenga permiso o regresa al inicio." actions={<Button variant="secondary">Ir al inicio</Button>} />
          </div>
        </Section>

        <Section id="tarjetas" title="Tarjeta 4:3"><CardSpecimens /></Section>

        <Section id="editorial" title="Tarjeta editorial 4:5">
          <p className="max-w-[60ch] text-arena">Solo para espacios como «En portada», con el encuadre de BR-12. Aquí se recorta desde el centro.</p>
          <EditorialCardSpecimen />
        </Section>

        <Section id="inventario" title="Lista de inventario">
          <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <h3 className="titulo text-titulo-m sm:text-titulo-l">Todo a la vista, <span className="acento-serif">con precio.</span></h3>
              <p className="mt-4 max-w-80 text-arena">Sabes qué hay y cuánto cuesta antes de escribirle a nadie.</p>
            </div>
            <InventorySpecimen />
          </div>
        </Section>

        <Section id="detalle" title="Detalle móvil"><DetailSpecimens /></Section>

        <Section id="niveles" title="Niveles del home móvil (V5; conteos de BR-17 simulados)"><LevelsDemo /></Section>

        <Section id="contacto" title="Contacto con el vendedor (BR-01, simulado)"><ContactDemo /></Section>

        <Section id="buscador" title="Buscador del header (sugerencias de BR-18 simuladas)"><SearchDemo /></Section>

        <Section id="contenido" title="Contenido de las páginas informativas"><ContentStatus /></Section>

        <p className="border-t border-linea pt-6 text-nota text-tabaco">Esta página solo existe en desarrollo.</p>
      </div>
    </main>
  );
}

/** Niveles V5: un solo acento naranja, fondos por luminosidad y la barra inferior fija. */
async function LevelsDemo() {
  const counts = await mockExploreCounts.getExploreCounts({});
  const tab = (key: "estilo" | "presupuesto" | "epoca", label: string, facet: "style" | "budget" | "era") => ({ key, label, rows: counts[facet].filter((row) => row.count).map((row) => ({ ...row, href: `/autos?${key}=${encodeURIComponent(row.key)}`, image: "", photo: null })) });
  const levels = [["semana", "01 · Auto de la semana", "#12110F"], ["seleccion", "02 · Selección", "#171512"], ["inventario", "03 · Inventario", "#1B1916"]] as const;
  return <div className="grid gap-6 lg:grid-cols-[1fr_24.375rem]">
    <div className="grid content-start gap-6">
      <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">{levels.map(([nivel, label, hex]) => (
        <li key={nivel} data-nivel={nivel} className="grid gap-3 rounded-panel bg-[var(--section-bg)] p-4 ring-1 ring-hueso/7"><p className="antetitulo text-acento">{label}</p><span className="etiqueta text-meta text-tabaco">{hex}</span></li>
      ))}</ul>
      <p className="max-w-[60ch] text-nota text-arena">Un solo acento, naranja <span className="etiqueta">#EC8340</span>. Los niveles cambian solo de luminosidad, con degradados de 160 px. Tarjetas sin bordes de color: contorno neutro al 7 %. La barra inferior no cambia de color; solo se mueve la raya del destino activo.</p>
      <div className="flex justify-center rounded-panel bg-nivel-inventario p-6">
        <div className="vidrio flex h-15 items-center gap-1 rounded-full border border-hueso/10 bg-[rgb(28_26_23/0.78)] px-2 shadow-[0_12px_36px_rgb(0_0_0/0.55)]">
          {["Inicio", "Explorar"].map((label, i) => <span key={label} className={`relative grid size-12 place-items-center text-meta ${i === 0 ? "text-hueso" : "text-tabaco"}`}>{label.slice(0, 3)}{i === 0 ? <NavIndicator /> : null}</span>)}
          <span className="mx-1 grid size-11 place-items-center rounded-full bg-acento text-noche">+</span>
          {["Guar", "Cta"].map((label) => <span key={label} className="grid size-12 place-items-center text-meta text-tabaco">{label}</span>)}
        </div>
      </div>
    </div>
    <div className="overflow-hidden rounded-panel ring-1 ring-linea"><ExploreLevels tabs={[tab("estilo", "Estilo", "style"), tab("presupuesto", "Presupuesto", "budget"), tab("epoca", "Época", "era")]} /></div>
  </div>;
}
