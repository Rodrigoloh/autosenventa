import type { Metadata } from "next";
import Link from "next/link";
import { FaqGroup, OpenFaqFromHash, type FaqItem } from "@/components/info/faq";
import { InfoPage } from "@/components/info/info-page";
import { focusRing } from "@/components/ui/styles";
import { siteConfig, supportMailto } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Preguntas frecuentes",
  description: "Respuestas sobre comprar, vender y tu cuenta en DRVN.",
  alternates: { canonical: "/preguntas" },
};

const link = cn("text-hueso underline decoration-hueso/40 underline-offset-4 hover:decoration-hueso", focusRing);
const { features, supportEmail } = siteConfig;

const comprar: FaqItem[] = [
  { id: "drvn-vende", question: "¿DRVN vende los autos?", answer: <p>No. Los autos son de sus dueños. DRVN conecta a vendedores y compradores, revisa los anuncios y protege la comunicación entre ellos.</p> },
  ...(features.contactRelay ? [{ id: "contactar", question: "¿Cómo contacto al vendedor?", answer: <p>Desde el anuncio, con «Contactar al vendedor». Necesitas una cuenta. Tu mensaje le llega por correo y su respuesta te llega a ti; ninguno ve el correo del otro hasta que lo compartan.</p> }] : []),
  { id: "verificado", question: "¿Lo que dice el anuncio está verificado?", answer: <p>Revisamos que el anuncio sea coherente, que las fotos sean reales y que no haya señales de fraude. Lo que cuenta el vendedor sobre mantenimiento, detalles y documentos es su declaración. Por eso te recomendamos verlo en persona y llevarlo con un mecánico. <Link href="/seguridad" className={link}>Cómo comprar con calma</Link>.</p> },
  { id: "sin-detalle", question: "¿Qué significa «Sin detalle» en Lo que cuenta el vendedor?", answer: <p>Que el vendedor no agregó información en esa sección. No significa que haya un problema; significa que conviene preguntarlo.</p> },
  { id: "bitacora", question: "¿Qué es la bitácora?", answer: <p>El registro de la historia del auto: cuándo lo adquirió su dueño actual y los servicios que ha declarado con fecha.{features.historyTransfer ? " Cuando un auto cambie de dueño dentro de DRVN, su historia lo acompañará." : ""}</p> },
  ...(features.saved ? [{ id: "guardar", question: "¿Puedo guardar autos para verlos después?", answer: <p>Sí. Toca el marcador en cualquier anuncio y lo encuentras en Guardados. Si el auto se vende o se pausa, desaparece de la lista y te avisamos.</p> }] : []),
  { id: "negociar", question: "¿Puedo negociar el precio?", answer: <p>Eso lo acuerdas directamente con el vendedor.</p> },
];

const vender: FaqItem[] = [
  { id: "costo", question: "¿Cuánto cuesta publicar?", answer: <p>{siteConfig.publishCost} Te avisaremos con anticipación de cualquier cambio.</p> },
  { id: "que-autos", question: "¿Qué autos se pueden publicar?", answer: <p>Autos interesantes que sean tuyos y que puedas vender legalmente. Si dudas de si el tuyo encaja, publícalo y lo revisamos.</p> },
  { id: "revision", question: "¿Cuánto tarda la revisión?", answer: <p>Revisamos tu anuncio en {siteConfig.reviewTime}. Si necesitamos cambios, te escribimos qué ajustar.</p> },
  { id: "cambios", question: "¿Por qué me pidieron cambios?", answer: <p>Casi siempre por fotos insuficientes o poco claras, datos que no coinciden o información de contacto dentro del texto. La nota de revisión te dice exactamente qué corregir.</p> },
  { id: "fotos", question: "¿Cuántas fotos necesito?", answer: <p>Mínimo 4. Los anuncios con más de 12 fotos reciben más mensajes. <Link href="/como-publicar" className={link}>Cómo tomar buenas fotos</Link>.</p> },
  ...(features.contactRelay ? [{ id: "telefono", question: "¿Mi teléfono aparece en el anuncio?", answer: <p>No. Los compradores te escriben por DRVN y tú decides cuándo compartir tu teléfono.</p> }] : []),
];

const cuenta: FaqItem[] = [
  { id: "contrasena", question: "Olvidé mi contraseña.", answer: <p>En la pantalla de acceso, <Link href="/recuperar-password" className={link}>«Olvidé mi contraseña»</Link>. Te mandamos un enlace a tu correo para crear una nueva.</p> },
  ...(supportEmail ? [{ id: "borrar-cuenta", question: "¿Cómo borro mi cuenta?", answer: <p>Escríbenos a <a href={supportMailto!} className={link}>{supportEmail}</a> y la eliminamos junto con tus anuncios y datos, salvo lo que la ley nos obligue a conservar.</p> }] : []),
];

export default function PreguntasPage() {
  return (
    <InfoPage eyebrow="04 · Ayuda" title="Preguntas frecuentes">
      <OpenFaqFromHash />
      <nav aria-label="Temas" className="-mt-6 flex flex-wrap gap-2">
        {[["comprar", "Comprar"], ["vender", "Vender"], ["cuenta", "Cuenta"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className={cn("etiqueta inline-flex h-9 items-center rounded-full border border-hueso/16 px-4 text-meta text-hueso hover:border-hueso/40", focusRing)}>{label}</a>
        ))}
      </nav>
      <FaqGroup id="comprar" title="Comprar" items={comprar} />
      <FaqGroup id="vender" title="Vender" items={vender} />
      <FaqGroup id="cuenta" title="Cuenta" items={cuenta} />
    </InfoPage>
  );
}
