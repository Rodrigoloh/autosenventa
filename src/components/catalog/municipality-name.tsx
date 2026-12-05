"use client";

import { useEffect, useState } from "react";
import { getMunicipalityById } from "@/app/autos/location-actions";

const key = (id: string) => `drvn:municipio:${id}`;

/**
 * Nombre del municipio cuando la URL solo trae el id (enlace compartido o recarga).
 * Primero lo que se guardó en esta sesión al elegirlo; si no está, getMunicipalityById.
 */
export function MunicipalityName({ id }: { id: string }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let stored: string | null = null;
    try { stored = sessionStorage.getItem(key(id)); } catch { /* sin almacenamiento */ }
    const lookup = stored ? Promise.resolve(stored)
      : getMunicipalityById(id).then((place) => (place ? `${place.name}, ${place.state}` : null));
    lookup
      .then((label) => {
        if (cancelled || !label) return;
        setName(label);
        try { sessionStorage.setItem(key(id), label); } catch { /* sin almacenamiento */ }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [id]);
  return <>{name ?? "tu municipio"}</>;
}
