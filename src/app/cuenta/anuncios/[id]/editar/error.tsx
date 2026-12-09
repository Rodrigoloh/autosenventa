"use client";

import { useEffect } from "react";
import { EditorNoDisponible } from "./editor-no-disponible";

/** Cualquier error al cargar el asistente (fotos, ficha, catálogo) se registra y se puede reintentar; nunca un 404. */
export default function EditarError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("[editar] error al cargar el asistente", { message: error.message, digest: error.digest }); }, [error]);
  return <EditorNoDisponible onRetry={reset} />;
}
