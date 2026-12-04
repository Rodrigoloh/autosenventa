import { SavedEmpty } from "@/components/info/saved-empty";
import { siteConfig } from "@/lib/site-config";

const omitted: Array<[string, string, string]> = [
  ["Agencias o revendedores («Lotes de agencia…»)", "Cómo publicar · Qué no publicamos", "DECIDIR 3"],
  ["Financiamiento, garantía o envío", "Preguntas · Comprar", "DECIDIR 5"],
  ["Editar un anuncio publicado", "Preguntas · Vender", "DECIDIR 6, con Codex"],
  ["Máximo de fotos («¿Cuántas fotos puedo subir?»)", "Preguntas · Vender", "DECIDIR 7, con Codex. Queda «¿Cuántas fotos necesito?» con el mínimo"],
  ["Cambio de nombre de usuario", "Preguntas · Cuenta", "DECIDIR 8, con Codex"],
  ["«Marcar como vendido»", "Cómo publicar · Después de publicar; Preguntas · Vender", "BR-20/BR-22"],
  ["Botón «Reportar»", "Seguridad · Reportar", "DECIDIR 9 (BR nuevo)"],
];

const gated: Array<[string, string, boolean]> = [
  ["Correo de soporte: «Atendemos reportes», «escríbenos a…», «avísanos…», «¿Cómo borro mi cuenta?»", "siteConfig.supportEmail", Boolean(siteConfig.supportEmail)],
  ["Contacto por DRVN: «Tus datos se quedan contigo», mensajes por correo, «¿Cómo contacto al vendedor?», «¿Mi teléfono aparece?»", "features.contactRelay", siteConfig.features.contactRelay],
  ["Guardados: «¿Puedo guardar autos?» y el estado vacío de abajo", "features.saved", siteConfig.features.saved],
  ["Aviso de revisión: «Te avisamos por correo cuando esté publicado…»", "features.reviewEmails", siteConfig.features.reviewEmails],
  ["Footer: «Recibe la selección de la semana» con campo de correo", "features.newsletter", siteConfig.features.newsletter],
  ["Bitácora que sigue al auto al cambiar de dueño (Nosotros y Preguntas)", "features.historyTransfer", siteConfig.features.historyTransfer],
];

/** Estado del contenido de las páginas informativas: lo omitido, lo condicionado y lo provisional. */
export function ContentStatus() {
  const cell = "border-b border-linea py-2.5 pr-4 align-top";
  return (
    <div className="grid gap-10 text-nota">
      <div>
        <h3 className="etiqueta mb-3 text-meta text-tabaco">Provisional (DECIDIR 1 y 2)</h3>
        <ul className="grid gap-1 text-hueso">
          <li>Costo: «{siteConfig.publishCost}»</li>
          <li>Plazo de revisión: «{siteConfig.reviewTime}»</li>
        </ul>
      </div>
      <div className="overflow-x-auto">
        <h3 className="etiqueta mb-3 text-meta text-tabaco">Omitido por ahora</h3>
        <table className="w-full text-left"><tbody>
          {omitted.map(([what, where, why]) => <tr key={what}><td className={`${cell} text-hueso`}>{what}</td><td className={`${cell} text-arena`}>{where}</td><td className={`${cell} text-tabaco`}>{why}</td></tr>)}
        </tbody></table>
      </div>
      <div className="overflow-x-auto">
        <h3 className="etiqueta mb-3 text-meta text-tabaco">Condicionado en src/lib/site-config.ts</h3>
        <table className="w-full text-left"><tbody>
          {gated.map(([what, flag, on]) => <tr key={flag}><td className={`${cell} text-hueso`}>{what}</td><td className={`${cell} etiqueta text-meta text-arena`}>{flag}</td><td className={`${cell} ${on ? "text-hueso" : "text-tabaco"}`}>{on ? "Visible" : "Oculto"}</td></tr>)}
        </tbody></table>
      </div>
      <div>
        <h3 className="etiqueta mb-5 text-meta text-tabaco">Guardados vacío (para A4)</h3>
        <SavedEmpty />
      </div>
    </div>
  );
}
