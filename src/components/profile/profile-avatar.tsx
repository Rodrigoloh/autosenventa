/* eslint-disable @next/next/no-img-element -- variantes ya dimensionadas por el pipeline de BR-25 */
import { initials, type PublicProfile } from "@/lib/public-profile";
import { cn } from "@/lib/utils";

/**
 * Avatar circular. Respaldo: las iniciales sobre una placa, al estilo del logo (contorno fino hueso,
 * letras espaciadas y los dos puntos en las esquinas).
 */
export function ProfileAvatar({ profile, size = 128, className }: { profile: Pick<PublicProfile, "avatar" | "displayName" | "username">; size?: number; className?: string }) {
  const src = profile.avatar ? (size <= 96 ? profile.avatar[96] : size <= 192 ? profile.avatar[192] : profile.avatar[400]) : null;
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full border-4 border-noche bg-tarjeta", className)} style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" width={size} height={size} className="size-full object-cover" /> : (
        <span aria-hidden="true" className="relative grid size-[62%] place-items-center rounded-[14%] border border-hueso/80">
          <span className="font-mono tracking-[0.3em] text-hueso" style={{ fontSize: size * 0.2, marginRight: "-0.3em" }}>{initials(profile)}</span>
          <span className="absolute top-[9%] left-[9%] size-[5%] min-h-0.5 min-w-0.5 rounded-full bg-hueso/80" />
          <span className="absolute right-[9%] bottom-[9%] size-[5%] min-h-0.5 min-w-0.5 rounded-full bg-hueso/80" />
        </span>
      )}
    </span>
  );
}
