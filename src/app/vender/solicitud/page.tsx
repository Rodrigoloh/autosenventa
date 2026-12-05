import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InfoBlock, InfoPage } from "@/components/info/info-page";
import { ApplicationForm, ApplicationPending, RedeemInvite } from "@/components/seller-access/forms";
import { getViewer } from "@/lib/auth";
import { mockSellerScenario } from "@/lib/seller-access-mock";
import { getViewerSellerAccess } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Solicita publicar tu auto", robots: { index: false, follow: false } };

/** Entrada para quien todavía no puede publicar (BR-24). Con el programa apagado, la página no existe. */
export default async function SellerApplicationPage() {
  if (!siteConfig.features.sellerAccess) notFound();
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=%2Fvender%2Fsolicitud");
  const access = await getViewerSellerAccess(viewer);
  if (access?.canCreateListing) redirect("/cuenta/anuncios/nuevo");
  const scenario = mockSellerScenario();
  const pending = access?.application?.status === "pending";
  const rejected = access?.application?.status === "rejected" ? access.application : null;

  return (
    <InfoPage eyebrow="Vender · Acceso" title="Solicita publicar tu auto."
      intro={<p>DRVN abre la publicación poco a poco. Cuéntanos del auto en dos minutos; revisamos cada solicitud a mano.</p>}>
      {pending ? <ApplicationPending /> : (
        <section aria-label="Solicitud" className="grid gap-6">
          {rejected?.reason ? <p role="note" className="rounded-[0.875rem] border border-hueso/10 p-4 text-arena">Tu solicitud anterior no se aprobó: {rejected.reason}</p> : null}
          <ApplicationForm scenario={scenario} />
        </section>
      )}
      <InfoBlock id="invitacion" title="¿Tienes una invitación?">
        <p>Si un vendedor de DRVN te invitó, escribe su código y tu cuenta podrá publicar de inmediato.</p>
        <RedeemInvite scenario={scenario} />
      </InfoBlock>
    </InfoPage>
  );
}
