import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <AppShell
      title="Mi cuenta"
      nav={[{ href: "/cuenta", label: "Mi cuenta" }, ...(siteConfig.features.profileEditing ? [{ href: "/cuenta/perfil", label: "Perfil público" }] : []), { href: "/cuenta/anuncios", label: "Mis anuncios" }, ...(siteConfig.features.sellerAccess ? [{ href: "/cuenta/invitaciones", label: "Mis invitaciones" }] : [])]}
      action={<Link href="/cuenta/anuncios/nuevo" className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-hueso px-4 py-3 text-sm font-bold text-noche hover:bg-hueso/90">Crear anuncio</Link>}
    >
      {children}
    </AppShell>
  );
}
