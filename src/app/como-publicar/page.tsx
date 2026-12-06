import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { InfoBlock, InfoList, InfoPage, InfoSteps } from "@/components/info/info-page";
import { buttonVariants } from "@/components/ui/button-variants";
import { getViewer } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Cómo publicar",
  description: "Publica tu auto en DRVN en cinco pasos: cuenta, datos, fotos, historia y revisión.",
  alternates: { canonical: "/como-publicar" },
};

const photoChecklist = [
  "Luz de día, sin sol directo. La hora antes del atardecer es la mejor.",
  "Fondo limpio: una calle tranquila, una pared lisa, un estacionamiento vacío.",
  "Las tomas que no pueden faltar: frente tres cuartos, perfil, trasera, interior completo, tablero encendido con el kilometraje, motor y llantas.",
  "Fotografía también los detalles que vas a mencionar: un golpe, un tapiz roto, una zona con óxido. Genera confianza.",
  "Sin filtros, sin marcas de agua y sin fotos de internet. Las fotos deben ser de tu auto.",
];

export default async function ComoPublicarPage() {
  const viewer = await getViewer();
  const sellHref = viewer ? "/cuenta/anuncios/nuevo" : "/login?next=%2Fcuenta%2Fanuncios%2Fnuevo";
  return (
    <InfoPage
      eyebrow="02 · Vender"
      title="Publica tu auto en cinco pasos."
      intro={<p>Publicar en DRVN toma unos 20 minutos si tienes las fotos a la mano. {siteConfig.publishCost}</p>}
    >
      <InfoSteps items={[
        { title: "Crea tu cuenta", body: <p>Solo necesitas un correo y un nombre de usuario. Tu nombre de usuario es lo que verán los compradores; tu correo nunca se muestra.</p> },
        { title: "Cuéntanos del auto", body: <p>Marca, modelo, año, versión, kilometraje, transmisión, ubicación y precio. Mientras más preciso, mejor te encuentran en las búsquedas.</p> },
        {
          title: "Sube buenas fotos",
          body: <>
            <p>Mínimo 6; lo ideal son de 12 a 20. Las fotos venden el auto antes que cualquier texto.</p>
            <ul aria-label="Lista de fotos" className="grid gap-2 rounded-[0.875rem] border border-hueso/7 bg-tarjeta p-4">
              {photoChecklist.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-acento/60"><Check className="size-3 stroke-[2.5] text-acento" /></span>
                  <span className="min-w-0 text-hueso">{item}</span>
                </li>
              ))}
            </ul>
          </>,
        },
        {
          title: "Cuenta su historia",
          body: <>
            <p>Esta es la parte que hace distinto un anuncio en DRVN.</p>
            <InfoList items={[
              <><strong>Historia:</strong> cómo llegó a ti, cuántos dueños ha tenido, cómo lo usas y por qué lo vendes.</>,
              <><strong>Mantenimiento:</strong> qué se le ha hecho y cuándo. Afinaciones, clutch, banda, suspensión, llantas, pintura, restauraciones.</>,
              <><strong>Detalles a considerar:</strong> lo que un comprador va a encontrar de todos modos. Decirlo antes te ahorra visitas perdidas y regateos.</>,
              <><strong>Documentos:</strong> factura original o refactura, tenencias, verificación y en qué estado está emplacado.</>,
            ]} />
          </>,
        },
        { title: "Envía a revisión", body: <p>Revisamos tu anuncio en {siteConfig.reviewTime}. Si algo falta, te pedimos cambios con una nota concreta; corriges y lo vuelves a enviar. Cuando está listo, se publica.</p> },
      ]} />
      <InfoBlock id="despues" title="Después de publicar">
        <InfoList items={[
          ...(siteConfig.features.contactRelay ? ["Los mensajes de compradores te llegan por correo. Respondes desde tu correo y DRVN hace de puente."] : []),
          "Puedes pausar el anuncio cuando quieras.",
        ]} />
      </InfoBlock>
      <InfoBlock id="que-no" title="Qué no publicamos">
        <InfoList items={[
          "Autos que no son tuyos o que no puedes vender legalmente.",
          "Autos con reporte de robo, sin documentos de procedencia o con número de serie alterado.",
          "Anuncios con fotos de otros sitios, precios simbólicos o datos de contacto dentro del texto.",
        ]} />
      </InfoBlock>
      <div><Link href={sellHref} className={buttonVariants({ size: "lg" })}>Publicar mi auto</Link></div>
    </InfoPage>
  );
}
