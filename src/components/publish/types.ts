import type { Dispatch, SetStateAction } from "react";
import type { PendingListingPhotoUpload } from "@/lib/listing-media";
import type { ResultadoLectura } from "@/lib/captura/a-br28";
import type { Detectados } from "./detectado";
import type { evaluatePublishDraft, PublishDraft, WizardIssue, StepId } from "@/lib/br28-draft";

export type TaxonomyItem = { id: number; name: string };
export type ModelItem = TaxonomyItem & { brand_id: number };
export type WizardPhoto = { id: string; url: string | null; width: number; height: number; isCover: boolean; deletionPending: boolean; shot?: string | null };

/** Lo que la página del servidor entrega al asistente. */
export type WizardData = {
  listingId: string;
  draft: PublishDraft;
  photos: WizardPhoto[];
  initialStep: StepId;
  /** Pesos vigentes del puntaje (BR-28). Sin ellos se usan los de `DEFAULT_RECOMMENDED_WEIGHTS`. */
  weights?: Record<string, number>;
  availablePhotoSlots: number;
  /** Reservas de subida que quedaron abiertas (por ejemplo, al cerrar la app a medio subir). */
  pendingUploads: PendingListingPhotoUpload[];
  brands: TaxonomyItem[];
  models: ModelItem[];
  categories: TaxonomyItem[];
  /** Marcas con más modelos en el catálogo: las sugerencias de la hoja de marca. */
  popularBrandIds: number[];
  hasPublicUsername: boolean;
  canDelete: boolean;
  /** Mensaje del equipo cuando el anuncio volvió con cambios solicitados. */
  reviewNote: string | null;
  /** Video subido del anuncio (BR-33): uno por anuncio; `ready` cuando el servidor ya verificó tipo y tamaño. */
  video: { id: string; status: string } | null;
};

export type WizardContext = WizardData & {
  draft: PublishDraft;
  set: (patch: Partial<PublishDraft>) => void;
  errorFor: (field: string) => string | undefined;
  photos: WizardPhoto[];
  setPhotos: Dispatch<SetStateAction<WizardPhoto[]>>;
  photoCount: number;
  evaluation: ReturnType<typeof evaluatePublishDraft>;
  goTo: (step: StepId, field?: string) => void;
  showMissing: (items: WizardIssue[]) => void;
  runSave: () => Promise<boolean>;
  step: StepId;
  onPhotoUploaded: () => void;
  hydrated: boolean;
  submit: () => void;
  submitting: boolean;
  submitError: { message: string; codes?: string[] } | null;
  /** Campos llenados por «Leer» que el vendedor no ha editado. */
  detectados: Detectados;
  /** Vuelca una lectura en los campos vacíos y los marca como DETECTADO. */
  aplicarLectura: (resultado: ResultadoLectura) => void;
};
