import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** Junto al contacto con el vendedor: la guía para comprar con calma. */
export function SafetyLink({ className }: { className?: string }) {
  return (
    <Link href="/seguridad" className={cn("flex items-center gap-2 text-nota text-arena hover:text-hueso", focusRing, className)}>
      <ShieldCheck aria-hidden="true" className="size-4 stroke-[1.6] text-acento" />
      Antes de comprar: cómo hacerlo con calma
    </Link>
  );
}
