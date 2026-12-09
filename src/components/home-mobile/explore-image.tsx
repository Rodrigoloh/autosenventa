"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Imagen de categoría: la propia de public/home/explorar; si falta (404), la foto del anuncio; si tampoco hay, nada. */
export function ExploreImage({ src, fallback, sizes, className }: { src: string; fallback: string | null; sizes: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const url = failed ? fallback : src;
  if (!url) return null;
  return <Image key={url} src={url} alt="" fill unoptimized sizes={sizes} onError={() => setFailed(true)} className={cn("object-cover object-center", className)} />;
}
