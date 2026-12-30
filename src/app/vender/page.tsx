import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InfoBlock, InfoPage } from "@/components/info/info-page";
import { buttonVariants } from "@/components/ui/button-variants";
import { getViewer } from "@/lib/auth";
import { getViewerSellerAccess } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Vender en DRVN" };
export const dynamic = "force-dynamic";

/**
 * Entrada única de «Vender». Quien puede publicar va directo al asistente; si no, publicamos por invitación
 * y se ofrece postular el auto (/vender/solicitud, apply_to_sell).
 */
export default async function SellPage() {
  const viewer = await getViewer();
  const access = await getViewerSellerAccess(viewer);
  if (!siteConfig.features.sellerAccess || (viewer && (!access || access.canCreateListing))) redirect("/cuenta/anuncios/nuevo");
  const apply = viewer ? "/vender/solicitud" : `/login?next=${encodeURIComponent("/vender/solicitud")}`;
  return (
    <InfoPage eyebrow="Vender" title="Por ahora publicamos por invitación."
      intro={<p>Estamos abriendo DRVN poco a poco y revisamos cada auto antes de que salga. Cuéntanos del tuyo: si encaja, te mandamos una invitación.</p>}>
      <InfoBlock id="postula" title="Postula tu auto">
        <p>Marca, modelo, año, municipio, una foto y por qué es especial. Dos minutos.</p>
        <Link href={apply} className={buttonVariants({ variant: "primary" })}>Postula tu auto</Link>
      </InfoBlock>
      <p className="text-nota text-tabaco">Equipo DRVN</p>
    </InfoPage>
  );
}
