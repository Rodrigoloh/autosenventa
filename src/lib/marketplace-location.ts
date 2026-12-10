import { z } from "zod";

export const MARKETPLACE_RADII = [10, 25, 50, 100, 250, 500] as const;
export type RadiusKm = typeof MARKETPLACE_RADII[number];
const radius = z.custom<RadiusKm>((value) => MARKETPLACE_RADII.some((item) => item === value));
export const municipalityIdSchema = z.string().regex(/^\d{5}$/);
export const marketplaceLocationSchema = z.union([
  z.strictObject({ stateId: z.string().regex(/^(0[1-9]|[12][0-9]|3[0-2])$/) }),
  z.strictObject({ municipalityId: municipalityIdSchema, radiusKm: radius }),
  z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radiusKm: radius }),
]);
export type MarketplaceLocation = z.infer<typeof marketplaceLocationSchema>;
export type MunicipalitySuggestion = { id: string; name: string; state: string };
