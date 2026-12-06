import type { Dispatch, SetStateAction } from "react";
import type { PendingListingPhotoUpload } from "@/lib/listing-media";
import type { evaluatePublishDraft, PublishDraft, ReadinessItem, StepId } from "@/lib/listing-completeness";

export type TaxonomyItem = { id: number; name: string };
export type ModelItem = TaxonomyItem & { brand_id: number };
export type WizardPhoto = { id: string; url: string | null; width: number; height: number; isCover: boolean; deletionPending: boolean };

/** Lo que la página del servidor entrega al asistente. */
export type WizardData = {
  listingId: string;
  draft: PublishDraft;
  photos: WizardPhoto[];
  initialStep: StepId;
  /** Sin `?paso=` en la URL: retomar el paso donde se quedó en este navegador («Continuar donde te quedaste»). */
  resumeSavedStep: boolean;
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
  showMissing: (items: ReadinessItem[]) => void;
  runSave: () => Promise<boolean>;
  step: StepId;
  onPhotoUploaded: () => void;
  hydrated: boolean;
  submit: () => void;
  submitting: boolean;
  submitError: { message: string; codes?: string[] } | null;
};
