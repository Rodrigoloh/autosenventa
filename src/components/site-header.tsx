import Link from "next/link";
import { Search } from "lucide-react";
import { DrvnIcon, DrvnLogo } from "@/components/patterns/drvn-logo";
import { focusRing } from "@/components/ui/styles";
import { UserMenu } from "@/components/user-menu";
import { getViewer } from "@/lib/auth";

export async function SiteHeader() {
  const viewer = await getViewer();
  const sellHref = viewer ? "/cuenta/anuncios/nuevo" : "/login?next=%2Fcuenta%2Fanuncios%2Fnuevo";
  return (
    // Móvil: fijo, vidrio gris neutro, solo placa y búsqueda (el menú pasa a la barra inferior).
    // Escritorio: el encabezado de siempre. El orden del DOM deja primero el de escritorio.
    <header className="vidrio sticky top-0 z-30 border-b border-white/6 bg-[rgb(17_17_17/0.72)] pt-[env(safe-area-inset-top)] text-hueso lg:relative lg:border-0 lg:bg-[var(--driven-ink)] lg:pt-0 lg:text-[var(--driven-paper)] lg:[backdrop-filter:none]">
      <div className="mx-auto hidden max-w-7xl flex-wrap lg:flex items-center gap-x-6 gap-y-3 px-5 py-4 lg:flex-nowrap lg:px-8 lg:py-5">
        <Link href="/" className={`-my-2.5 inline-flex min-h-11 shrink-0 items-center ${focusRing}`}><DrvnLogo /></Link>
        <nav aria-label="Principal" className="order-3 flex w-full items-center gap-5 overflow-x-auto border-t public-rule pt-3 text-[11px] font-semibold sm:gap-7 lg:order-none lg:w-auto lg:overflow-visible lg:border-0 lg:pt-0">
          <Link href="/autos" className="py-1 text-zinc-300 transition-colors hover:text-white">Explorar</Link>
          <Link href="/eventos" className="py-1 text-zinc-300 transition-colors hover:text-white">Eventos</Link>
          <Link href="/nosotros" className="py-1 text-zinc-300 transition-colors hover:text-white">Nosotros</Link>
          <Link href={sellHref} className="inline-flex min-h-9 shrink-0 items-center rounded-md bg-hueso text-noche px-4 font-bold transition-colors hover:bg-hueso/90">Vende tu auto</Link>
        </nav>
        <div className="order-4 flex w-full items-center gap-2.5 lg:order-none lg:ml-auto lg:w-auto">
        <form action="/autos" role="search" className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-borde-control bg-black/20 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-hueso sm:max-w-64 lg:w-56 lg:flex-none xl:w-64">
          <Search className="ml-3 size-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <label className="sr-only" htmlFor="global-search">Buscar autos</label>
          <input id="global-search" name="q" placeholder="Buscar autos" className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-xs text-white outline-none placeholder:text-zinc-400" />
          <button aria-label="Buscar" className="grid h-full w-9 shrink-0 place-items-center border-l public-rule text-zinc-400 transition-colors hover:text-white"><Search className="size-3.5" aria-hidden="true" /></button>
        </form>
        <div className="shrink-0 text-xs font-semibold">
          {!viewer
            ? <Link href="/login" className="inline-flex min-h-9 items-center rounded-md border border-white/15 px-3 text-zinc-200 transition-colors hover:border-orange-400 hover:text-white">Ingresar</Link>
            : <UserMenu username={viewer.username ?? null} displayName={viewer.display_name ?? null} role={viewer.role} />}
        </div>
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
