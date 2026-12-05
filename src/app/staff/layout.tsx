import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["staff", "admin"]);
  const nav = [{ href: "/staff", label: "Resumen" }, { href: "/staff/anuncios", label: "Revisión" }, ...(siteConfig.features.sellerAccess ? [{ href: "/staff/solicitudes", label: "Solicitudes" }] : []), { href: "/staff/comentarios", label: "Comentarios" }, { href: "/staff/usuarios", label: "Usuarios" }, { href: "/staff/taxonomia", label: "Taxonomía" }, { href: "/cuenta", label: "Mi cuenta" }];
  return <AppShell title="Staff" nav={nav} dense>{children}</AppShell>;
}
