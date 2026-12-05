import { siteConfig } from "@/lib/site-config";
import type { SellerAccess } from "@/lib/seller-access";
import { createMockSellerAccess, mockSellerScenario } from "@/lib/seller-access-mock";

/** Adaptador del servidor. Hoy el simulado; con BR-24 integrado, las acciones de @/app/seller-access/actions. */
export function sellerAccessAdapter() {
  return createMockSellerAccess(mockSellerScenario());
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

export async function getFoundingSeller(username: string) {
  if (!siteConfig.features.sellerAccess) return false;
  return sellerAccessAdapter().getFoundingSeller(username);
}
