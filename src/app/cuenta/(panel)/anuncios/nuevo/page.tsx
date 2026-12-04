import type { Metadata } from "next";
import Link from "next/link";
import { CreateListingForm } from "@/components/create-listing-form";

export const metadata: Metadata = { title: "Crear anuncio", robots: { index: false, follow: false } };

export default function NewListingPage() {
  return (
    <section className="max-w-2xl border-y py-12">
      <p className="antetitulo text-acento">Nuevo anuncio</p>
      <h1 className="mt-3 text-4xl titulo">Empieza con un borrador</h1>
      <p className="mt-4 leading-7 text-arena">Crearemos un borrador privado a tu nombre. Después podrás completar y guardar los datos del vehículo.</p>
      <p className="mt-4 text-sm"><Link href="/como-publicar" className="font-semibold underline underline-offset-4 hover:text-acento">Cómo publicar: fotos, historia y revisión</Link></p>
      <CreateListingForm />
    </section>
  );
}
