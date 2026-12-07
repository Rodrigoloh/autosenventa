import type { Dispatch, SetStateAction } from "react";
import type { Detectados } from "@/components/publish/detectado";
import type { usePhotoUploads } from "@/components/publish/use-photo-uploads";
import type { WizardData, WizardPhoto } from "@/components/publish/types";
import type { evaluatePublishDraft, PublishDraft } from "@/lib/br28-draft";
import type { ExtrasBr31 } from "@/lib/captura/contrato-br31";
import type { TarjetaId } from "@/lib/publicar/tarjetas";

export type Guardado = { estado: "idle" | "guardando" | "guardado" | "error"; at?: number; mensaje?: string };

/** Lo que cada tarjeta recibe del asistente. */
export type Asistente = {
  data: WizardData;
  draft: PublishDraft;
  set: (patch: Partial<PublishDraft>) => void;
  detectados: Detectados;
  br31: ExtrasBr31;
  setBr31: (patch: ExtrasBr31) => void;
  texto: string;
  setTexto: (texto: string) => void;
  notas: string[];
  leido: boolean;
  photos: WizardPhoto[];
  visibles: WizardPhoto[];
  setPhotos: Dispatch<SetStateAction<WizardPhoto[]>>;
  uploads: ReturnType<typeof usePhotoUploads>;
  runSave: () => Promise<boolean>;
  evaluation: ReturnType<typeof evaluatePublishDraft>;
  serverErrors: Record<string, string>;
  ir: (tarjeta: TarjetaId) => void;
  abrirEtiquetador: (id?: string) => void;
  etiquetando: string | null;
  setEtiquetando: (id: string | null) => void;
  avanzarEtiquetador: (recienEtiquetada?: string) => void;
  actual: TarjetaId;
  hydrated: boolean;
  enviando: boolean;
  errorEnvio: string | null;
  setToast: (texto: string | null) => void;
};
