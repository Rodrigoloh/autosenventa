/**
 * Contrato de BR-31 (Codex, backend/br-31) tal como lo usa el asistente publicar-v2.
 *
 * TODO(BR-31): la rama backend/br-31 todavía no está en el remoto y no hay columnas para esto. Mientras tanto:
 *  - Las tomas recomendadas «Trasera ¾» y «Cajuela» no existen en el enum `listing_photo_shot` de BR-30: al servidor
 *    se manda `shot: null` y la toma vive en este navegador (`PublishLocalExtras.br31.tomas`).
 *  - El material de los asientos y la cobertura del seguro no tienen columna: viven en `PublishLocalExtras.br31`.
 * Al integrar BR-31: mandar estas tomas como `shot`, y asientos y cobertura en el guardado normal, con los nombres
 * del contrato. No inventar columnas antes.
 */

export const TOMAS_RECOMENDADAS = [["trasera34", "Trasera ¾"], ["cajuela", "Cajuela"]] as const;
export type TomaRecomendada = (typeof TOMAS_RECOMENDADAS)[number][0];
export const esTomaRecomendada = (value: unknown): value is TomaRecomendada => TOMAS_RECOMENDADAS.some(([key]) => key === value);

export const ASIENTOS = [["tela", "Tela"], ["piel", "Piel"], ["vinipiel", "Vinipiel"], ["alcantara", "Alcántara"], ["piel_alcantara", "Piel y alcántara"], ["otro", "Otro"]] as const;
export type Asientos = (typeof ASIENTOS)[number][0];

export const COBERTURAS = [["amplia", "Amplia"], ["limitada", "Limitada"], ["rc", "Responsabilidad civil"], ["clasico", "Para clásicos (valor convenido)"], ["plataforma", "Plataforma o app"]] as const;
export type Cobertura = (typeof COBERTURAS)[number][0];

/** Lo de BR-31 que hoy solo vive en el navegador. */
export type ExtrasBr31 = {
  asientos?: Asientos | "";
  cobertura?: Cobertura | "";
  /** Id de la foto → toma recomendada. */
  tomas?: Record<string, TomaRecomendada>;
};
