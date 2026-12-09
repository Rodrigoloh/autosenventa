"use client";

import { createContext, useContext } from "react";
import type { CampoFicha } from "@/lib/captura/a-br28";

export type Detectados = Partial<Record<CampoFicha, { valor: string; fragmento: string | null }>>;

/** Lo que «Leer» llenó y el vendedor todavía no edita. */
export const DetectadosContext = createContext<Detectados>({});

/** El campo de ubicación agrupa ciudad y estado. */
const DE_FIELD: Record<string, CampoFicha[]> = { location: ["city", "stateRegion"] };

export function useDetectado(field: string) {
  const detectados = useContext(DetectadosContext);
  const campos = DE_FIELD[field] ?? [field as CampoFicha];
  const encontrados = campos.map((campo) => detectados[campo]).filter((item): item is NonNullable<typeof item> => Boolean(item));
  return encontrados.length ? { fragmento: encontrados.map((item) => item.fragmento).find(Boolean) ?? null } : null;
}

export function ChipDetectado() {
  return <span className="etiqueta shrink-0 rounded-full bg-acento/15 px-1.5 py-0.5 text-[9px] leading-none text-acento">Detectado</span>;
}
