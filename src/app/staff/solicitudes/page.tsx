import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewQueue } from "@/components/seller-access/review-queue";
import { mockSellerScenario } from "@/lib/seller-access-mock";
import { sellerAccessAdapter } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Solicitudes de vendedores", robots: { index: false, follow: false } };

export default async function SellerApplicationsPage() {
  if (!siteConfig.features.sellerAccess) notFound();
  const result = await sellerAccessAdapter().listSellerApplications("pending");
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Staff</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Solicitudes de vendedores</h1>
      <p className="mt-4 mb-8 text-stone-600">Pendientes, de la más antigua a la más reciente. Aprobar da acceso para publicar; rechazar pide un motivo.</p>
      {result.ok ? <ReviewQueue scenario={mockSellerScenario()} items={result.data.items} /> : <p role="alert" className="text-red-700">No pudimos cargar las solicitudes.</p>}
    </>
  );
}
