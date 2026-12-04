import type { Metadata } from "next";
import { InfoBlock, InfoList, InfoPage, InfoSteps } from "@/components/info/info-page";
import { focusRing } from "@/components/ui/styles";
import { siteConfig, supportMailto } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Seguridad",
  description: "Qué hace DRVN, qué no hace y cómo comprar y vender un auto con calma.",
  alternates: { canonical: "/seguridad" },
};

const link = cn("text-hueso underline decoration-hueso/40 underline-offset-4 hover:decoration-hueso", focusRing);

export default function SeguridadPage() {
  const email = siteConfig.supportEmail;
  return (
    <InfoPage
      eyebrow="03 · Seguridad"
      title="Compra y vende con calma."
      intro={<p>La mayoría de las compraventas salen bien cuando nadie tiene prisa. Estas son las reglas que seguimos en DRVN y las que te recomendamos seguir a ti.</p>}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="hace-titulo" className="rounded-[1rem] border border-hueso/7 bg-tarjeta p-6">
          <p className="antetitulo text-acento">Lo que hace DRVN</p>
          <h2 id="hace-titulo" className="sr-only">Lo que hace DRVN</h2>
          <div className="mt-5 text-arena [&_strong]:font-normal [&_strong]:text-hueso">
            <InfoList items={[
              <><strong>Revisamos cada anuncio</strong> antes de publicarlo y retiramos los que no cumplen.</>,
              siteConfig.features.contactRelay
                ? <><strong>Protegemos tus datos.</strong> Los mensajes pasan por DRVN; nadie ve tu correo ni tu teléfono hasta que tú decidas compartirlos. El número de serie se muestra parcialmente.</>
                : <><strong>Protegemos tus datos.</strong> El número de serie se muestra parcialmente.</>,
              <><strong>Moderamos las conversaciones públicas</strong> y ocultamos lo que sea spam, agresivo o exponga datos personales.</>,
              ...(email ? [<><strong>Atendemos reportes.</strong> Si algo no te cuadra en un anuncio o un mensaje, escríbenos y lo revisamos.</>] : []),
            ]} />
          </div>
        </section>
        <section aria-labelledby="no-hace-titulo" className="rounded-[1rem] border border-hueso/7 p-6">
          <p className="etiqueta text-meta text-tabaco">Lo que DRVN no hace</p>
          <h2 id="no-hace-titulo" className="sr-only">Lo que DRVN no hace</h2>
          <p className="mt-5 text-arena">DRVN no es parte de la compraventa. No inspeccionamos los autos físicamente, no recibimos pagos, no damos garantía y no verificamos la documentación original. Lo que cuenta el vendedor es su declaración; revísalo tú en persona.</p>
        </section>
      </div>

      <InfoBlock id="comprar" title="Si vas a comprar">
        <InfoSteps items={[
          { title: "Ve a verlo en persona.", body: <p>De día, en un lugar público o en el domicilio del vendedor si te da confianza. Lleva a alguien contigo.</p> },
          { title: "Revisa el número de serie", body: <p>Del tablero, la puerta y la factura: deben coincidir. Consulta el auto en el <strong>REPUVE</strong> (<a href="https://www.repuve.gob.mx" target="_blank" rel="noopener noreferrer" className={link}>repuve.gob.mx</a>); es gratis.</p> },
          { title: "Pide la factura original", body: <p>O la cadena de refacturas completa, las tenencias o comprobantes de pago de los últimos años y la identificación del vendedor. El nombre de la factura debe coincidir.</p> },
          { title: "Llévalo con tu mecánico", body: <p>O con un especialista en la marca antes de cerrar el trato. Si el vendedor no lo permite, es una señal.</p> },
          { title: "Haz un contrato de compraventa", body: <p>Firmado por los dos, con datos del auto, precio, fecha y hora de entrega.</p> },
          { title: "Paga por transferencia", body: <p>Al nombre que aparece en la factura y solo después de tener auto, llaves y documentos. Evita llevar efectivo.</p> },
        ]} />
      </InfoBlock>

      <InfoBlock id="alertas" title="Señales de alerta">
        <ul className="grid gap-2">
          {[
            "Te piden un anticipo para «apartarlo» antes de que lo veas.",
            "El precio está muy por debajo de lo normal para ese modelo.",
            "El vendedor «está fuera de la ciudad» y el auto lo entrega otra persona o una transportista.",
            "Te presionan para decidir hoy.",
            "Quieren sacar la conversación de DRVN de inmediato o te mandan links para pagar.",
            "Los documentos están a nombre de alguien que no aparece.",
          ].map((item) => (
            <li key={item} className="flex gap-3 rounded-[0.75rem] border border-acento/25 px-4 py-3 text-hueso">
              <span aria-hidden="true" className="etiqueta text-acento">!</span><span className="min-w-0">{item}</span>
            </li>
          ))}
        </ul>
      </InfoBlock>

      <InfoBlock id="vender" title="Si vas a vender">
        <InfoList items={[
          "No compartas tu domicilio en el anuncio. Acuerda el lugar de la cita por mensaje.",
          "No entregues el auto ni la factura hasta confirmar en tu banco que el dinero llegó y es irreversible.",
          "Desconfía de comprobantes de pago por captura de pantalla.",
          "No aceptes cheques ni pagos por un monto mayor con «devolución de la diferencia».",
          "Al vender, entrega una copia de la factura endosada y da de baja las placas o haz el cambio de propietario según tu estado.",
        ]} />
      </InfoBlock>

      <InfoBlock id="reportar" title="Si algo sale mal">
        {email ? <p>Si ves algo raro, escríbenos a <a href={supportMailto!} className={link}>{email}</a>.</p> : null}
        <p>Si fuiste víctima de un fraude, denuncia ante el Ministerio Público de tu estado{email ? " y avísanos para retirar el anuncio y conservar la información que pida la autoridad" : ""}.</p>
      </InfoBlock>
    </InfoPage>
  );
}
