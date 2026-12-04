import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InfoPage } from "@/components/info/info-page";
import { RedeemInvite } from "@/components/seller-access/forms";
import { getViewer } from "@/lib/auth";
import { mockSellerScenario } from "@/lib/seller-access-mock";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Invitación para publicar", robots: { index: false, follow: false } };

/** Enlace directo de invitación: llena el código y pide confirmar. Sin sesión, pasa por el acceso y regresa. */
export default async function InvitePage({ params }: { params: Promise<{ codigo: string }> }) {
  if (!siteConfig.features.sellerAccess) notFound();
  const code = decodeURIComponent((await params).codigo).slice(0, 100);
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/invitacion/${code}`)}`);
  return (
    <InfoPage eyebrow="Invitación" title="Te invitaron a publicar en DRVN."
      intro={<p>Confirma el código para que tu cuenta pueda publicar su primer auto.</p>}>
      <RedeemInvite scenario={mockSellerScenario()} initialCode={code} />
    </InfoPage>
  );
}
