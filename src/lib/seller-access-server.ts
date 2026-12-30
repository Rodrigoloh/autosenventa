import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/lib/site-config";
import type { SellerAccess } from "@/lib/seller-access";
import { sellerActions } from "@/lib/seller-access-actions";

/** Adaptador del servidor: las acciones reales de BR-24 (`@/app/seller-access/actions`). */
export function sellerAccessAdapter() {
  return sellerActions;
}

/** Acceso del usuario, o null si el programa está apagado o no hay sesión. */
export async function getViewerSellerAccess(viewer: { id: string } | null): Promise<SellerAccess | null> {
  if (!siteConfig.features.sellerAccess || !viewer) return null;
  const result = await sellerAccessAdapter().getMySellerAccess();
  return result.ok && result.data.programEnabled ? result.data : null;
}

/** «Vender» lleva a crear el anuncio; sin acceso, a la solicitud. Sin sesión, al acceso con regreso. */
export function sellEntry(viewer: unknown, access: SellerAccess | null) {
  if (!viewer) return { href: "/login?next=%2Fcuenta%2Fanuncios%2Fnuevo", label: "Vender" };
  if (access && !access.canCreateListing) return { href: "/vender/solicitud", label: "Solicita publicar" };
  return { href: "/cuenta/anuncios/nuevo", label: "Vender" };
}

export async function getFounderLabel(username: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_founder_badge", { target_username: username });
  return typeof data?.label === "string" ? data.label : null;
}
