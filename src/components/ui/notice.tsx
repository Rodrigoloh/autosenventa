import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: { icon: Info, className: "border-linea-fuerte bg-carbon", iconClass: "text-arena" },
  success: { icon: CircleCheck, className: "border-exito/40 bg-exito-suave", iconClass: "text-exito" },
  warning: { icon: TriangleAlert, className: "border-aviso/40 bg-aviso-suave", iconClass: "text-aviso" },
  danger: { icon: CircleAlert, className: "border-peligro/40 bg-peligro-suave", iconClass: "text-peligro" },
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
    <div role={role} className={cn("flex gap-3 rounded-foto border p-4 text-cuerpo text-hueso", toneClass, className)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconClass)} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {children ? <div className="mt-1 text-arena">{children}</div> : null}
      </div>
    </div>
  );
}
