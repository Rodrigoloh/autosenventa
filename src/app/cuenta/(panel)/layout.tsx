import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <AppShell
      title="Mi cuenta"
      nav={[{ href: "/cuenta", label: "Mi cuenta" }, { href: "/cuenta/anuncios", label: "Mis anuncios" }, ...(siteConfig.features.sellerAccess ? [{ href: "/cuenta/invitaciones", label: "Mis invitaciones" }] : [])]}
    >
      {children}
    </AppShell>
  );
}
