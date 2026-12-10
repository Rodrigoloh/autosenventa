import type { MunicipalitySuggestion } from "@/lib/marketplace-location";
import type { Dispatch, SetStateAction } from "react";
import type { Detectados } from "@/components/publish/detectado";
import type { usePhotoUploads } from "@/components/publish/use-photo-uploads";
import type { WizardData, WizardPhoto } from "@/components/publish/types";
import type { evaluatePublishDraft, PublishDraft } from "@/lib/br28-draft";
import type { TarjetaId } from "@/lib/publicar/tarjetas";

export type Guardado = { estado: "idle" | "guardando" | "guardado" | "error"; at?: number; mensaje?: string };

/** Lo que cada tarjeta recibe del asistente. */
export type Asistente = {
  data: WizardData;
  draft: PublishDraft;
  /** `conservarDetectados`: el cambio viene de la lectura (p. ej. el municipio resuelto) y conserva «de tu texto». */
  set: (patch: Partial<PublishDraft>, opciones?: { conservarDetectados?: boolean }) => void;
  detectados: Detectados;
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
  /** Varios municipios coinciden con la ciudad leída: el vendedor elige uno. */
  candidatosMunicipio: MunicipalitySuggestion[];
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
