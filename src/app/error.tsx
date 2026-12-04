"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/info/message-page";
import { buttonVariants } from "@/components/ui/button-variants";

/** «Ya nos avisaron» se omite: todavía no hay reporte automático de errores. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <MessagePage eyebrow="Error" title="Algo se descompuso." text="Intenta de nuevo en un momento.">
      <button type="button" onClick={reset} className={buttonVariants()}>Reintentar</button>
    </MessagePage>
  );
}
