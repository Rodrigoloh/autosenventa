"use client";

import { useState, useTransition } from "react";
import { selfApproveListingAction } from "@/app/staff/anuncios/actions";
import { Modal } from "@/components/ui/dialog";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/**
 * «Publicar (autoaprobación)»: solo para el superadmin en su propio anuncio (BR-32). Pide confirmación y usa
 * claim + decide; el historial queda con «autoaprobado por superadmin».
 */
export function Autoaprobacion({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("min-h-11 rounded-full border border-acento px-5 text-sm font-bold text-acento hover:bg-acento/10", focusRing)}>
        Publicar (autoaprobación)
      </button>
      <Modal open={open} onClose={() => { setOpen(false); setAviso(null); }} title="¿Publicar sin revisión?"
        description="Es tu propio anuncio. Se publica de inmediato y queda registrado que lo autoaprobaste."
        footer={(
          <>
            <button type="button" onClick={() => setOpen(false)} className={cn("min-h-11 rounded-full px-5 text-sm font-semibold text-hueso", focusRing)}>Cancelar</button>
            <button type="button" disabled={pending} onClick={() => start(async () => { const result = await selfApproveListingAction(listingId); if (result?.message) setAviso(result.message); })} className={cn("min-h-11 rounded-full bg-hueso px-5 text-sm font-bold text-noche disabled:opacity-50", focusRing)}>{pending ? "Publicando…" : "Sí, publicar"}</button>
          </>
        )}>
        {aviso ? <p role="alert" className="text-nota text-peligro">{aviso}</p> : <p className="text-nota text-arena">Staff y admin no ven esta opción.</p>}
      </Modal>
    </>
  );
}
