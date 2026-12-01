import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center gap-1.5 rounded-control px-2 py-1 text-nota font-semibold [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-linea text-tinta",
        history: "bg-bitacora-suave text-bitacora",
        disclosure: "bg-detalle-suave text-detalle",
        success: "bg-exito-suave text-exito",
        warning: "bg-aviso-suave text-aviso",
        danger: "bg-peligro-suave text-peligro",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

/** El texto debe entenderse sin el color. `history` no significa «verificado». */
export function Badge({ tone, className, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span {...props} className={cn(badgeVariants({ tone }), className)} />;
}
