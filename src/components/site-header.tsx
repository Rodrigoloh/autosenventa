import Link from "next/link";
import { Search } from "lucide-react";
import { DrvnIcon, DrvnLogo } from "@/components/patterns/drvn-logo";
import { focusRing } from "@/components/ui/styles";
import { SearchBox } from "@/components/search-box";
import { buttonVariants } from "@/components/ui/button-variants";
import { UserMenu } from "@/components/user-menu";
import { cn } from "@/lib/utils";
import { getViewer } from "@/lib/auth";
import { getViewerSellerAccess, sellEntry } from "@/lib/seller-access-server";

export async function SiteHeader() {
  const viewer = await getViewer();
  // Con el programa de acceso (BR-24) encendido, quien no tiene acceso ve «Solicita publicar».
  const sell = sellEntry(viewer, await getViewerSellerAccess(viewer));
  return (
    // Móvil: fijo, vidrio gris neutro, solo placa y búsqueda (el menú pasa a la barra inferior).
    // Escritorio: va primero en el DOM.
    <header className="vidrio sticky top-0 z-30 border-b border-white/6 bg-[rgb(17_17_17/0.72)] pt-[env(safe-area-inset-top)] text-hueso lg:border-linea lg:bg-noche lg:pt-0 lg:[backdrop-filter:none]">
      {/* Escritorio: una función, un lugar. Logo · buscador · Explorar · Vender · cuenta. Eventos y Nosotros viven en el footer. */}
      <div className="mx-auto hidden h-19 max-w-7xl items-center gap-6 px-8 lg:flex">
        <Link href="/" className={`-my-2.5 inline-flex min-h-11 shrink-0 items-center ${focusRing}`}><DrvnLogo /></Link>
        <SearchBox className="max-w-md min-w-0 flex-1" />
        <nav aria-label="Principal" className="ml-auto flex shrink-0 items-center gap-2">
          <Link href="/autos" className={`inline-flex min-h-10 items-center px-3 text-nota text-arena transition-colors hover:text-hueso ${focusRing}`}>Explorar</Link>
          <Link href={sell.href} className={cn(buttonVariants(), "min-h-10 px-5 text-nota")}>{sell.label}</Link>
        </nav>
        <div className="shrink-0">
          {!viewer
            ? <Link href="/login" className={`inline-flex min-h-10 items-center rounded-full border border-hueso/16 px-4 text-nota text-hueso transition-colors hover:border-hueso/50 ${focusRing}`}>Ingresar</Link>
            : <UserMenu username={viewer.username ?? null} displayName={viewer.display_name ?? null} role={viewer.role} />}
        </div>
      </div>
      <div className="flex h-16 items-center gap-2.5 px-4 lg:hidden">
        <Link href="/" aria-label="DRVN" className={`grid min-h-11 min-w-11 shrink-0 place-items-center rounded-md text-hueso ${focusRing}`}><DrvnIcon className="h-[2.125rem]" /></Link>
        <Link href="/autos#buscar" className={`flex h-[2.625rem] min-w-0 flex-1 items-center gap-2.5 rounded-full border border-linea bg-carbon px-4 text-[0.9375rem] text-arena ${focusRing}`}>
          <Search className="size-[1.0625rem] shrink-0 text-hueso" aria-hidden="true" />Buscar un auto
        </Link>
      </div>
    </header>
  );
}
