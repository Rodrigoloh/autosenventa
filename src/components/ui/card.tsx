import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Para agrupar acciones o formularios. Las tarjetas de auto no llevan caja. */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={cn("min-w-0 rounded-panel bg-carbon p-5 text-hueso sm:p-8", className)}
    />
  );
}
