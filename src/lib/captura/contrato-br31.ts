/**
 * Contrato de BR-31 (docs/BR31_CONTRATO_CC.md) tal como lo usa el asistente publicar-v2.
 *  - «Trasera ¾» y «Cajuela» son valores de `listing_photo_shot`: se guardan como cualquier otra toma.
 *  - Asientos y cobertura son `listings.seat_material` / `listings.insurance_coverage` (borrador: `seatMaterial`,
 *    `insuranceCoverage`). La cobertura solo vale con seguro vigente.
 *  - Equipamiento: lista de hasta 40 textos de 1 a 60 caracteres.
 */

export const TOMAS_RECOMENDADAS = [["trasera34", "Trasera ¾"], ["cajuela", "Cajuela"]] as const;
export type TomaRecomendada = (typeof TOMAS_RECOMENDADAS)[number][0];
export const esTomaRecomendada = (value: unknown): value is TomaRecomendada => TOMAS_RECOMENDADAS.some(([key]) => key === value);

export const ASIENTOS = [["tela", "Tela"], ["piel", "Piel"], ["vinipiel", "Vinipiel"], ["alcantara", "Alcántara"], ["piel_alcantara", "Piel y alcántara"], ["otro", "Otro"]] as const;
export type Asientos = (typeof ASIENTOS)[number][0];

export const COBERTURAS = [["amplia", "Amplia"], ["limitada", "Limitada"], ["rc", "Responsabilidad civil"], ["clasico", "Para clásicos (valor convenido)"], ["plataforma", "Plataforma o app"]] as const;
export type Cobertura = (typeof COBERTURAS)[number][0];

export const EQUIPO_MAX = 40;
export const EQUIPO_MAX_LARGO = 60;
