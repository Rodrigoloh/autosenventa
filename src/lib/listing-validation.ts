import { z } from "zod";

export const EDITABLE_LISTING_STATUSES = ["draft", "changes_requested"] as const;
export const DELETABLE_LISTING_STATUSES = ["draft"] as const;

export const BODY_STYLES = ["Coupé", "Sedán", "Convertible", "Hatchback", "SUV", "Pickup", "Vagoneta", "Otro"] as const;
export const TRANSMISSIONS = ["Manual", "Automática", "Automatizada", "CVT", "Otra"] as const;
export const DRIVETRAINS = ["Delantera", "Trasera", "Integral", "4x4", "Otra"] as const;
export const FUEL_TYPES = ["Gasolina", "Diésel", "Híbrido", "Eléctrico", "Otro"] as const;

const optionalText = (maximum: number) => z.string().trim().max(maximum).transform((value) => value || null);
const optionalId = z.string().trim().refine((value) => value === "" || /^\d+$/.test(value), "Selecciona una opción válida.")
  .transform((value) => value ? Number(value) : null);
const optionalNumber = (schema: z.ZodNumber) => z.string().trim().refine(
  (value) => value === "" || Number.isFinite(Number(value)),
  "Ingresa un número válido.",
).transform((value) => value === "" ? null : Number(value)).pipe(schema.nullable());

export const listingDraftSchema = z.object({
  seat_material: z.union([z.literal(''), z.enum(['tela','piel','vinipiel','alcantara','piel_alcantara','otro'])]).optional().transform(v=>v === '' ? null : v),
  insurance_coverage: z.union([z.literal(''), z.enum(['amplia','limitada','rc','clasico','plataforma'])]).optional().transform(v=>v === '' ? null : v),
  capture_meta: z.string().optional().transform((value,ctx) => { if (!value) return undefined; try { if (new TextEncoder().encode(value).length <= 8192) return JSON.parse(value); } catch {} ctx.addIssue({code:"custom",message:"Metadatos inválidos (máximo 8 KB)."}); return z.NEVER; }),
  transmission_speeds: z.union([z.literal(""),z.coerce.number().int().min(3).max(10)]).optional().transform(v=>v===""?null:v),
  last_step: z.union([z.literal(""),z.coerce.number().int().min(1).max(7)]).transform(value => value === "" ? undefined : value).optional(),
  brand_text: optionalText(100).optional(),
  model_text: optionalText(100).optional(),
  category_id: optionalId,
  brand_id: optionalId,
  model_id: optionalId,
  variant: optionalText(100),
  year: optionalNumber(z.number().int().min(1886).max(new Date().getFullYear() + 1)),
  city: optionalText(100),
  state_region: optionalText(100),
  price_mxn: optionalNumber(z.number().min(0).max(9_999_999_999.99)),
  mileage_km: optionalNumber(z.number().int().min(0).max(99_999_999)),
  exterior_color: optionalText(60),
  interior_color: optionalText(60),
  body_style: z.union([z.literal(""), z.enum(BODY_STYLES)]).transform((value) => value || null),
  transmission: z.union([z.literal(""), z.enum(TRANSMISSIONS)]).transform((value) => value || null),
  drivetrain: z.union([z.literal(""), z.enum(DRIVETRAINS)]).transform((value) => value || null),
  fuel_type: z.union([z.literal(""), z.enum(FUEL_TYPES)]).transform((value) => value || null),
  engine: optionalText(120),
  owner_description: optionalText(5000),
  ownership_history: optionalText(5000),
  usage_history: optionalText(5000).optional(),
  maintenance_history: optionalText(5000),
  modifications: optionalText(5000),
  known_issues: optionalText(5000),
  sale_reason: optionalText(2000),
}).superRefine((value, context) => {
  if (value.model_id !== null && value.brand_id === null) {
    context.addIssue({ code: "custom", path: ["model_id"], message: "Selecciona primero la marca." });
  }
});

export type ListingDraftValues = z.infer<typeof listingDraftSchema>;
export type ListingActionState = {
  code?: import("./seller-listing-errors").SellerListingError;
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export const initialListingActionState: ListingActionState = { status: "idle" };

export function listingDraftFromFormData(formData: FormData) {
  return listingDraftSchema.safeParse(Object.fromEntries(
    Object.keys(listingDraftSchema.shape).map((key) => [key, formData.get(key) ?? (["seat_material","insurance_coverage"].includes(key) ? undefined : "")]),
  ));
}

export function provisionalTitle(parts: { year?: number | null; brand?: string | null; model?: string | null; variant?: string | null }) {
  return [parts.year, parts.brand, parts.model, parts.variant?.trim()].filter(Boolean).join(" ") || "Borrador sin identificar";
}
