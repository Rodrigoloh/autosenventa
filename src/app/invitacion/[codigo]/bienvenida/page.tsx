import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getInvitePreview } from "@/app/invitacion/actions";
import { redeemSellerInvite } from "@/app/seller-access/actions";
import { InviteRedeemError, InviteWelcome } from "@/components/invitacion/landing";
import { getViewer } from "@/lib/auth";
import { SELLER_ERROR_TEXT, type SellerError } from "@/lib/seller-access";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Bienvenido a DRVN", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  ...SELLER_ERROR_TEXT,
  INVALID_INVITE: "Esta invitación no es válida o ya la usó otra cuenta.",
  EXPIRED_INVITE: "Esta invitación venció. Ábrela otra vez para pedir una nueva.",
  EMAIL_UNCONFIRMED: "Confirma tu correo con el link que te mandamos y vuelve a abrir la invitación.",
  ALREADY_FOUNDER: "Tu cuenta ya tiene una placa de fundador.",
  ALREADY_APPROVED: "Tu cuenta ya puede publicar.",
  FORBIDDEN: "Esta cuenta no puede aceptar esta invitación.",
};

/**
 * Canje automático: aquí se llega al aceptar con sesión o al volver del correo de confirmación.
 * redeem_seller_invite es idempotente para la misma cuenta, así que recargar no repite nada.
 */
export default async function WelcomePage({ params }: { params: Promise<{ codigo: string }> }) {
  if (!siteConfig.features.sellerAccess) notFound();
  const code = decodeURIComponent((await params).codigo).trim().slice(0, 100);
  const here = `/invitacion/${encodeURIComponent(code)}/bienvenida`;
  if (!(await getViewer())) redirect(`/login?next=${encodeURIComponent(here)}`);
  const result = await redeemSellerInvite(code);
  if (!result.ok) return <InviteRedeemError message={ERRORS[result.code as SellerError] ?? SELLER_ERROR_TEXT.UNKNOWN} />;
  const preview = await getInvitePreview(code);
  const data = preview.status === "invalid" ? null : preview;
  return <InviteWelcome type={data?.type ?? "seller"} number={data?.founderNumber ?? null} />;
}
