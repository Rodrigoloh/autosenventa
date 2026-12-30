import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/bottom-nav";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SITE_NAME } from "@/lib/constants";
import { getViewer } from "@/lib/auth";
import { dmMono, instrumentSerif, interTight } from "./fonts";
import { getViewerSellerAccess, sellEntry } from "@/lib/seller-access-server";
import "./globals.css";

/** Base de las URL absolutas (og:image, canónicas). Sin la variable, Next usa la del despliegue. */
function siteUrl() {
  try { return process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined; }
  catch { return undefined; }
}

export const viewport: Viewport = { themeColor: "#111111", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: "Automóviles interesantes, publicados por sus propietarios.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const viewer = await getViewer();
  const sellHref = sellEntry(viewer, await getViewerSellerAccess(viewer)).href;
  return (
    <html
      lang="es-MX"
      className={`${interTight.variable} ${instrumentSerif.variable} ${dmMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-noche text-hueso">
        <div data-cromo className="contents"><SiteHeader /></div>
        {/* Protección contra el desborde horizontal: el clip va aquí y no en un ancestro del header, para no romper su sticky. */}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">{children}</div>
        <div data-cromo className="contents"><SiteFooter sellHref={sellHref} /></div>
        <div data-cromo className="contents"><BottomNav sellHref={sellHref} viewer={viewer ? { username: viewer.username ?? null, displayName: viewer.display_name ?? null, role: viewer.role } : null} /></div>
      </body>
    </html>
  );
}
