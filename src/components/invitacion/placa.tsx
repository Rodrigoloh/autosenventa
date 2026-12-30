import { cn } from "@/lib/utils";

/**
 * Placa estilo P6 (marco redondeado con dos remaches en diagonal), con texto en mono.
 * `size="lg"`: pieza visual de la landing; `sm`: arriba de la invitación; `chip`: en perfil y ficha.
 */
export function Placa({ text, size = "lg", className }: { text: string; size?: "lg" | "sm" | "chip"; className?: string }) {
  const [top, bottom] = text.split(" · ");
  const rivet = "absolute rounded-full bg-current";
  if (size === "chip") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 rounded-[0.3rem] border border-current px-1.5 py-0.5 font-mono text-[0.625rem] tracking-[0.14em] text-acento uppercase", className)}>
        {text}
      </span>
    );
  }
  const lg = size === "lg";
  return (
    <div role="img" aria-label={text}
      className={cn("relative grid aspect-square place-items-center border-current text-hueso",
        lg ? "w-[min(17rem,70vw)] rounded-[1.6rem] border-[3px]" : "w-14 rounded-[0.55rem] border-[1.5px]", className)}>
      <span aria-hidden="true" className={cn(rivet, lg ? "top-4 left-4 size-2.5" : "top-1.5 left-1.5 size-1")} />
      <span aria-hidden="true" className={cn(rivet, lg ? "right-4 bottom-4 size-2.5" : "right-1.5 bottom-1.5 size-1")} />
      <span aria-hidden="true" className="grid place-items-center gap-1 text-center font-mono uppercase">
        <span className={cn("tracking-[0.22em]", lg ? "text-[1.05rem]" : "text-[0.42rem]")}>{top}</span>
        {bottom ? <span className={cn("leading-none font-light tracking-[-0.04em] text-acento", lg ? "text-[5.5rem]" : "text-[1.35rem]")}>{bottom}</span> : null}
      </span>
    </div>
  );
}
