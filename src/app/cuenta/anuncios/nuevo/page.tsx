import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateListingForm } from "@/components/create-listing-form";
import { requireUser } from "@/lib/auth";
import { sellerLimitMessage } from "@/lib/seller-access";
import { getViewerSellerAccess } from "@/lib/seller-access-server";

export const metadata: Metadata = { title: "Crear anuncio", robots: { index: false, follow: false } };

export default async function NewListingPage() {
  // Programa de acceso (BR-24): sin acceso, la solicitud; con el cupo de activos lleno, el aviso antes del botón.
  const access = await getViewerSellerAccess(await requireUser());
  if (access && !access.canCreateListing) redirect("/vender/solicitud");
  const full = access && access.activeCount >= access.activeLimit;
  return (
    <section className="max-w-2xl border-y py-12">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Nuevo anuncio</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Empieza con un borrador</h1>
      <p className="mt-4 leading-7 text-stone-600">Crearemos un borrador privado a tu nombre. Después podrás completar y guardar los datos del vehículo.</p>
      <p className="mt-4 text-sm"><Link href="/como-publicar" className="font-semibold underline underline-offset-4 hover:text-accent">Cómo publicar: fotos, historia y revisión</Link></p>
      {full ? <p role="alert" className="mt-8 border border-amber-700 bg-amber-50 p-4 text-sm font-semibold text-amber-950">{sellerLimitMessage("SELLER_ACTIVE_LIMIT", access.activeLimit)} Pausa o cierra uno para publicar otro.</p> : <CreateListingForm />}
    </section>
  );
}
