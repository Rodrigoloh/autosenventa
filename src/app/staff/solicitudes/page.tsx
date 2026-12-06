import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewQueue } from "@/components/seller-access/review-queue";
import { sellerAccessAdapter } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Solicitudes de vendedores", robots: { index: false, follow: false } };

export default async function SellerApplicationsPage() {
  if (!siteConfig.features.sellerAccess) notFound();
  const result = await sellerAccessAdapter().listSellerApplications("pending");
  return (
    <>
      <p className="etiqueta text-meta text-tabaco">Staff</p>
      <h1 className="mt-3 titulo text-titulo-s md:text-titulo-m">Solicitudes de vendedores</h1>
      <p className="mt-4 mb-8 text-arena">Pendientes, de la más antigua a la más reciente. Aprobar da acceso para publicar; rechazar pide un motivo.</p>
      {result.ok ? <ReviewQueue items={result.data.items} /> : <p role="alert" className="text-peligro">No pudimos cargar las solicitudes.</p>}
    </>
  );
}
