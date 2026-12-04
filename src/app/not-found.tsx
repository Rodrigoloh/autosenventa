import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/info/message-page";
import { buttonVariants } from "@/components/ui/button-variants";

export const metadata: Metadata = { title: "Página no encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <MessagePage eyebrow="404" title="Este camino no lleva a ningún lado." text="La página que buscas no existe o el anuncio ya no está publicado.">
      <Link href="/" className={buttonVariants()}>Volver al inicio</Link>
      <Link href="/autos" className={buttonVariants({ variant: "secondary" })}>Explorar autos</Link>
    </MessagePage>
  );
}
