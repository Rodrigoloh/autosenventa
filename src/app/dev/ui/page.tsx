import type { Metadata } from "next";
import { CarFront, CircleCheck, Clock, Lock, NotebookText, SearchX, TriangleAlert, Wrench } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DialogDemo, PendingDemo, TabsDemo, ToastDemo } from "./demos";
import { DetailHeaderSpecimen, sampleCars, VehicleCardSpecimen, VehicleName } from "./specimens";

export const metadata: Metadata = { title: "Sistema de diseño", robots: { index: false, follow: false } };

const colors = [
  ["fondo", "#F3F5F4", "Página"], ["superficie", "#FFFFFF", "Formularios y paneles"],
  ["tinta", "#15191C", "Texto, encabezado y galería"], ["tinta-elevada", "#252B30", "Paneles sobre tinta"],
  ["grafito", "#56616A", "Texto secundario"], ["niebla", "#B7C0C6", "Texto secundario sobre tinta"],
  ["linea", "#D5DBDE", "Separadores"], ["borde", "#77838B", "Borde de controles"],
  ["senal", "#B93815", "Solo acciones"], ["senal-fuerte", "#942A0D", "Acción con el cursor encima"],
  ["bitacora", "#2F6148", "Historia y servicios"], ["bitacora-suave", "#E5EFE9", "Fondo de historia"],
  ["detalle", "#855000", "Defectos declarados"], ["detalle-suave", "#F8EDDC", "Fondo de defectos"],
  ["exito", "#1E6B3C", "Acción completada"], ["exito-suave", "#E3F2E8", "Fondo de éxito"],
  ["aviso", "#755000", "Requiere atención"], ["aviso-suave", "#FBF0CF", "Fondo de aviso"],
  ["peligro", "#A3262A", "Errores y borrado"], ["peligro-suave", "#FBE8E7", "Fondo de error"],
] as const;

const typeScale = [
  ["titulo text-titulo-xl", "Título XL · 52 px", "Mazda MX-5 1994"],
  ["titulo text-titulo-l", "Título L · 34 px", "Autos con historia"],
  ["titulo text-titulo-m", "Título M · 28 px", "Lo que debes saber"],
  ["titulo text-titulo-s", "Título S · 22 px", "Servicios y mantenimiento"],
  ["text-guia", "Guía · 18 px", "Contada por quienes los manejan. ¿Qué año buscas?"],
  ["text-cuerpo", "Cuerpo · 16 px", "Pingüino, kilómetro, año: áéíóú ñ ü ¿? ¡! «» · $385,000 · 84,000 km"],
  ["text-nota text-grafito", "Nota · 13 px", "Declarado por el propietario en noviembre"],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="grid min-w-0 gap-6 border-t border-linea py-10">
      <h2 id={`${id}-titulo`} className="titulo text-titulo-m">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  // Solo con `next dev`: devuelve 404 en builds de producción, incluidas las vistas previas de Vercel.
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <main className="flex-1 bg-fondo text-cuerpo text-tinta">
      <div className="mx-auto w-full max-w-7xl px-5 py-10 lg:px-8">
        <h1 className="titulo text-titulo-l">Archivo vivo</h1>
        <p className="mt-3 mb-10 max-w-[65ch] text-guia text-grafito">
          Sistema de diseño de DRVN. Los autos, usuarios y fotos de esta página son ficticios.
        </p>

        <Section id="color" title="Color">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-5">
            {colors.map(([name, hex, use]) => (
              <li key={name} className="min-w-0">
                <div className="h-16 rounded-control border border-linea" style={{ backgroundColor: `var(--color-${name})` }} />
                <p className="mt-2 font-semibold wrap-break-word">{name}</p>
                <p className="text-nota text-grafito">{hex}<br />{use}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="tipografia" title="Tipografía">
          <div className="grid gap-6">
            {typeScale.map(([className, label, sample]) => (
              <div key={label} className="grid min-w-0 gap-1 sm:grid-cols-[11rem_1fr] sm:items-baseline sm:gap-6">
                <p className="text-nota text-grafito">{label}</p>
                <p className={`min-w-0 wrap-break-word ${className}`}><VehicleName name={sample} /></p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="botones" title="Button">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Ver fotos</Button>
            <Button variant="secondary">Ver perfil</Button>
            <Button variant="ghost">Cancelar</Button>
            <Button variant="danger">Eliminar borrador</Button>
            <Button size="lg">Enviar a revisión</Button>
            <Button disabled>No disponible</Button>
            <PendingDemo />
          </div>
          <div className="sobre-tinta flex flex-wrap gap-3 rounded-control p-5">
            <Button variant="inverse">Ver las 9 fotos</Button>
            <Button variant="ghost">Cerrar galería</Button>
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
            <Badge tone="history"><Wrench aria-hidden="true" />Historial parcial, según el propietario</Badge>
            <Badge tone="disclosure"><NotebookText aria-hidden="true" />1 defecto declarado</Badge>
            <Badge tone="success"><CircleCheck aria-hidden="true" />Publicado</Badge>
            <Badge tone="warning"><Clock aria-hidden="true" />Cambios solicitados</Badge>
            <Badge tone="danger"><TriangleAlert aria-hidden="true" />Rechazado</Badge>
          </div>
        </Section>

        <Section id="avisos" title="Notice">
          <div className="grid gap-4 sm:grid-cols-2">
            <Notice title="Tu borrador es privado">Solo tú puedes verlo hasta que lo envíes.</Notice>
            <Notice tone="success" title="Guardamos tus cambios" />
            <Notice tone="warning" title="Te faltan 3 fotos">Necesitas al menos 8 para enviar el anuncio.</Notice>
            <Notice tone="danger" title="No pudimos guardar">Revisa tu conexión e inténtalo de nuevo.</Notice>
          </div>
        </Section>

        <Section id="tarjeta" title="Card">
          <Card className="max-w-lg">
            <h3 className="titulo text-titulo-s">Antes de enviar</h3>
            <p className="mt-2 text-grafito">Revisa que las fotos y los datos correspondan a tu auto.</p>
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
                <Skeleton className="aspect-[4/3] rounded-none" />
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

        <Section id="auto" title="Prueba: tarjeta de auto">
          <p className="max-w-[65ch] text-grafito">
            Foto horizontal, foto vertical con poca luz y anuncio con datos incompletos. Son ilustraciones; falta probar con fotos reales.
          </p>
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {sampleCars.map((car) => <VehicleCardSpecimen key={car.name} car={car} />)}
          </div>
        </Section>

        <Section id="detalle" title="Prueba: encabezado del detalle">
          <div className="grid gap-16">
            {sampleCars.map((car) => <DetailHeaderSpecimen key={car.name} car={car} />)}
          </div>
        </Section>

        <p className="flex items-center gap-2 border-t border-linea pt-6 text-nota text-grafito">
          <CarFront className="size-4" aria-hidden="true" />Esta página solo existe en desarrollo.
        </p>
      </div>
    </main>
  );
}
