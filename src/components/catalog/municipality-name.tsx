"use client";

import { useSyncExternalStore } from "react";

/** El nombre se guarda en esta sesión al elegir el municipio (la URL solo lleva el id). */
export function MunicipalityName({ id }: { id: string }) {
  const name = useSyncExternalStore(
    () => () => {},
    () => { try { return sessionStorage.getItem(`drvn:municipio:${id}`); } catch { return null; } },
    () => null,
  );
  return <>{name ?? "tu municipio"}</>;
}
