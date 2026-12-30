import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getInvitePreview } from "@/app/invitacion/actions";
import { InviteLanding } from "@/components/invitacion/landing";
import { getViewer } from "@/lib/auth";
import { landingState } from "@/lib/invitacion";
import { siteConfig } from "@/lib/site-config";

// Sin código ni datos del auto en título, descripción o imagen (la imagen OG es genérica: opengraph-image.tsx).
export const metadata: Metadata = {
  title: "Tienes una invitación a DRVN",
  description: "Autos interesantes, publicados por sus propietarios.",
  robots: { index: false, follow: false },
  openGraph: { title: "Tienes una invitación a DRVN", description: "Autos interesantes, publicados por sus propietarios." },
};
export const dynamic = "force-dynamic";

/** Landing de invitación (BR-36): se adapta al tipo y al estado. Se abre sin sesión. */
export default async function InvitePage({ params }: { params: Promise<{ codigo: string }> }) {
  if (!siteConfig.features.sellerAccess) notFound();
  const code = decodeURIComponent((await params).codigo).trim().slice(0, 100);
  const [preview, viewer] = await Promise.all([getInvitePreview(code), getViewer()]);
  const welcome = `/invitacion/${encodeURIComponent(code)}/bienvenida`;
  // Sin sesión: registro con regreso. `next` viaja en el link de confirmación del correo y al login.
  const acceptHref = viewer ? welcome : `/registro?next=${encodeURIComponent(welcome)}`;
  const data = preview.status === "invalid" ? null : preview;
  return (
    <InviteLanding state={landingState(preview)} type={data?.type ?? "seller"} number={data?.founderNumber ?? null}
      car={data?.carLabel ?? null} expiresAt={data?.expiresAt ?? null} sample={data?.exampleListing ?? null}
      acceptHref={acceptHref} code={code} />
  );
}
