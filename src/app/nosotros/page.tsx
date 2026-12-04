import type { Metadata } from "next";
import Link from "next/link";
import { InfoBlock, InfoList, InfoPage } from "@/components/info/info-page";
import { buttonVariants } from "@/components/ui/button-variants";
import { getViewer } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Nosotros",
  description: "DRVN es un lugar para comprar y vender autos interesantes en México, con la historia de cada auto al centro.",
  alternates: { canonical: "/nosotros" },
};

export default async function NosotrosPage() {
  const viewer = await getViewer();
  const sellHref = viewer ? "/cuenta/anuncios/nuevo" : "/login?next=%2Fcuenta%2Fanuncios%2Fnuevo";
  return (
    <InfoPage
      eyebrow="01 · Nosotros"
      title={<>Autos con historia, <span className="acento-serif text-acento">contada por quien los cuida.</span></>}
      intro={<p>DRVN es un lugar para comprar y vender autos interesantes en México. No todos los autos: los que alguien eligió por gusto, mantuvo con cuidado y hoy quiere que pasen a buenas manos.</p>}
    >
      <InfoBlock id="por-que" title="Por qué existe">
        <p>Vender un auto especial en un portal genérico es frustrante. Se pierde entre miles de anuncios, las preguntas son las mismas de siempre y nadie ve lo que lo hace distinto. Comprarlo tampoco es fácil: cuesta saber qué es cierto, qué se le ha hecho y qué hay que revisar.</p>
        <p>DRVN pone el auto y su historia al centro. Cada anuncio se revisa antes de publicarse, y cada vendedor cuenta lo que sabe: el mantenimiento, los detalles a considerar y los papeles.</p>
      </InfoBlock>
      <InfoBlock id="que-autos" title="Qué autos encuentras aquí">
        <p>Clásicos, deportivos, japoneses de los noventa, alemanes de siempre, proyectos a medio camino y autos raros que no sabías que buscabas. Lo que los une no es el precio ni el año, sino que alguien los eligió a propósito.</p>
      </InfoBlock>
      <InfoBlock id="como" title="Cómo lo hacemos">
        <InfoList items={[
          <><strong>Revisamos cada anuncio</strong> antes de publicarlo: fotos reales, datos coherentes y una descripción honesta.</>,
          <><strong>El vendedor cuenta lo que sabe.</strong> Mantenimiento, detalles a considerar y documentos, cada cosa en su lugar, para que compares sin adivinar.</>,
          ...(siteConfig.features.contactRelay ? [<><strong>Tus datos se quedan contigo.</strong> El contacto pasa por DRVN; tu correo y tu teléfono no aparecen en el anuncio.</>] : []),
          ...(siteConfig.features.historyTransfer ? [<><strong>La bitácora sigue al auto.</strong> Los servicios y la historia quedan registrados con el auto, no con el anuncio.</>] : []),
        ]} />
      </InfoBlock>
      <section aria-label="Cierre" className="border-t border-linea pt-7">
        <p className="acento-serif text-titulo-xs text-hueso">Hecho en Monterrey por gente que maneja.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/autos" className={buttonVariants()}>Explorar autos</Link>
          <Link href={sellHref} className={buttonVariants({ variant: "secondary" })}>Publicar mi auto</Link>
        </div>
      </section>
    </InfoPage>
  );
}
