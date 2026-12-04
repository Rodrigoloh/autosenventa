import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyInvites } from "@/components/seller-access/invites";
import { requireUser } from "@/lib/auth";
import { mockSellerScenario } from "@/lib/seller-access-mock";
import { getViewerSellerAccess, sellerAccessAdapter } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Mis invitaciones", robots: { index: false, follow: false } };

export default async function InvitesPage() {
  if (!siteConfig.features.sellerAccess) notFound();
  const viewer = await requireUser();
  const access = await getViewerSellerAccess(viewer);
  const invites = await sellerAccessAdapter().getMySellerInvites();
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Cuenta</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Mis invitaciones</h1>
      <p className="mt-4 mb-8 text-stone-600">Invita a quien tenga un auto que valga la pena: con tu invitación puede publicar sin esperar revisión de acceso.</p>
      {access?.canCreateListing && invites.ok
        ? <MyInvites scenario={mockSellerScenario()} invites={invites.data} allowance={access.inviteAllowance} />
        : <p className="border-y py-6 text-stone-600">Las invitaciones se activan cuando tu cuenta puede publicar.</p>}
    </>
  );
}
