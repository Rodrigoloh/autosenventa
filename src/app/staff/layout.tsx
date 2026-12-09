import { StaffContent, StaffNav } from "@/components/staff/staff-nav";
import { requireRole } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRole(["staff", "admin"]);
  const groups = [
    { title: "Operación", items: [
      { href: "/staff", label: "Inicio" }, { href: "/staff/anuncios", label: "Revisión" }, { href: "/staff/comentarios", label: "Comentarios" },
      { href: "/staff/usuarios", label: "Usuarios" }, { href: "/staff/perfiles", label: "Moderación de perfiles" }, { href: "/staff/taxonomia", label: "Taxonomía" },
    ] },
    // Las secciones de admin no se muestran a staff y sus rutas responden 404.
    ...(["admin", "superadmin"].includes(viewer.role) ? [{ title: "Admin", items: [
      { href: "/staff/roles", label: "Usuarios y roles" }, { href: "/staff/editorial", label: "Editorial" },
      ...(siteConfig.features.sellerAccess ? [{ href: "/staff/solicitudes", label: "Solicitudes de vendedor" }] : []),
      { href: "/staff/vendedores", label: "Programa de vendedores" },
    ] }] : []),
    { title: "Cuenta", items: [{ href: "/cuenta", label: "Mi cuenta" }] },
  ];
  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-6 bg-noche px-5 py-8 text-hueso md:grid-cols-[220px_minmax(0,1fr)] md:gap-10 md:py-12 lg:px-8">
      <aside className="grid content-start gap-4 md:sticky md:top-24 md:self-start">
        <p className="etiqueta text-meta text-acento">{viewer.role === "superadmin" ? "Superadmin" : viewer.role === "admin" ? "Admin" : "Staff"} · DRVN</p>
        <StaffNav groups={groups} />
      </aside>
      <div className="min-w-0"><StaffContent>{children}</StaffContent></div>
    </main>
  );
}
