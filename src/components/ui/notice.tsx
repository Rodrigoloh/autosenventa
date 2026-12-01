import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: { icon: Info, className: "border-borde bg-superficie", iconClass: "text-grafito" },
  success: { icon: CircleCheck, className: "border-exito bg-exito-suave", iconClass: "text-exito" },
  warning: { icon: TriangleAlert, className: "border-aviso bg-aviso-suave", iconClass: "text-aviso" },
  danger: { icon: CircleAlert, className: "border-peligro bg-peligro-suave", iconClass: "text-peligro" },
} as const;

/** Mensaje que permanece en la página. Usa `role` solo si aparece después de una acción. */
export function Notice({ tone = "info", title, role, className, children }: {
  tone?: keyof typeof tones;
  title: string;
  role?: "status" | "alert";
  className?: string;
  children?: ReactNode;
}) {
  const { icon: Icon, className: toneClass, iconClass } = tones[tone];
  return (
    <div role={role} className={cn("flex gap-3 rounded-control border p-4 text-cuerpo text-tinta", toneClass, className)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconClass)} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children ? <div className="mt-1">{children}</div> : null}
      </div>
    </div>
  );
}
