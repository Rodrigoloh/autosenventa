import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-nota font-medium [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "border-linea-fuerte text-arena",
        success: "border-transparent bg-exito-suave text-exito",
        warning: "border-transparent bg-aviso-suave text-aviso",
        danger: "border-transparent bg-peligro-suave text-peligro",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

/** Estado de un trámite, no del auto. El texto debe entenderse sin el color. */
export function Badge({ tone, className, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span {...props} className={cn(badgeVariants({ tone }), className)} />;
}
