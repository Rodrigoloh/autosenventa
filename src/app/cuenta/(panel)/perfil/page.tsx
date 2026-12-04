import type { Metadata } from "next";
import { ProfileEditor } from "@/components/profile/profile-editor";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { title: "Perfil público", robots: { index: false, follow: false } };

export default async function ProfileEditPage() {
  if (!siteConfig.features.profileEditing) notFound();
  const viewer = await requireUser();
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Cuenta</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Perfil público</h1>
      <p className="mt-4 mb-8 text-stone-600">Lo que ven los compradores en tu página de vendedor.</p>
      {viewer.username
        ? <ProfileEditor username={viewer.username} />
        : <p className="border-y py-6 text-stone-600">Primero elige tu nombre de usuario en Mi cuenta.</p>}
    </>
  );
}
