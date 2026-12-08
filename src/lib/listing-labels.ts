// Etiquetas en español para los códigos guardados. No cambian los valores que se envían.

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  original_invoice: "Factura original",
  refactura: "Refactura",
  dealer_invoice: "Factura de agencia",
  insurance_invoice: "Factura de aseguradora",
  import_pedimento: "Pedimento de importación",
  foreign_title: "Título extranjero",
  antique_vehicle: "Documentación de auto antiguo",
  other: "Otra documentación",
};

export const ORIGINALITY_LABELS: Record<string, string> = {
  unknown: "Sin especificar",
  original: "Original",
  mostly_original: "Mayormente original",
  restomod: "Restomod",
  modified: "Modificado",
  heavily_modified: "Muy modificado",
};

export const DECLARED_STATUS_LABELS: Record<string, string> = {
  unknown: "Sin especificar",
  yes: "Sí",
  no: "No",
  not_applicable: "No aplica",
};

export const SERVICE_HISTORY_LABELS: Record<string, string> = {
  unknown: "Sin especificar",
  complete: "Completo",
  partial: "Parcial",
  none: "Sin historial",
};

export const MODIFICATION_CATEGORY_LABELS: Record<string, string> = {
  engine: "Motor",
  suspension: "Suspensión",
  wheels: "Rines y llantas",
  brakes: "Frenos",
  exhaust: "Escape",
  body: "Carrocería",
  interior: "Interior",
  electronics: "Electrónica",
  drivetrain: "Tren motriz",
  other: "Otra",
};

export const FLAW_CATEGORY_LABELS: Record<string, string> = {
  exterior: "Exterior",
  interior: "Interior",
  mechanical: "Mecánico",
  electrical: "Eléctrico",
  cosmetic: "Estético",
  other: "Otro",
};

export const VIDEO_TYPE_LABELS: Record<string, string> = {
  walkaround: "Recorrido",
  cold_start: "Arranque en frío",
  engine_running: "Motor encendido",
  driving: "En movimiento",
  exhaust: "Escape",
  interior: "Interior",
  other: "Otro",
};

export const COMMENT_REPORT_REASON_LABELS: Record<string, string> = {
  spam: "Spam",
  harassment: "Acoso",
  false_information: "Información falsa",
  personal_information: "Información personal",
  inappropriate: "Inapropiado",
  other: "Otro",
};

export const COMMENT_REPORT_STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  reviewed: "Revisado",
  dismissed: "Descartado",
  actioned: "Resuelto",
};

const FIELD_LABELS: Record<string, string> = {
  category: "Categoría",
  description: "Descripción",
  document_available: "El propietario declara tener comprobante",
  document_type: "Documento",
  duration_seconds: "Duración en segundos",
  emissions_status: "Verificación",
  external_url: "Enlace",
  insurance_current: "Seguro vigente",
  keys_count: "Llaves",
  mileage_km: "Kilometraje",
  name: "Nombre",
  owners_manual: "Manual del propietario",
  legal_origin: "Origen legal",
  registration_region: "Estado de emplacado",
  photo_id: "Foto",
  registration_card: "Tarjeta de circulación",
  service_date: "Fecha de servicio",
  service_history_level: "Historial de servicio",
  sort_order: "Orden",
  status: "Estado",
  taxes_current: "Tenencias al corriente",
  title: "Título",
  type: "Tipo",
};

const VALUE_LABELS: Record<string, Record<string, string>> = {
  document_type: DOCUMENT_TYPE_LABELS,
  emissions_status: DECLARED_STATUS_LABELS,
  insurance_current: DECLARED_STATUS_LABELS,
  owners_manual: DECLARED_STATUS_LABELS,
  registration_card: DECLARED_STATUS_LABELS,
  taxes_current: DECLARED_STATUS_LABELS,
  service_history_level: SERVICE_HISTORY_LABELS,
  status: { processing: "En proceso", ready: "Listo", rejected: "Rechazado" },
  type: VIDEO_TYPE_LABELS,
};

const CATEGORY_LABELS = { modification: MODIFICATION_CATEGORY_LABELS, flaw: FLAW_CATEGORY_LABELS };

export function richFieldLabel(field: string) {
  return FIELD_LABELS[field] ?? field;
}

/** Un código desconocido se muestra tal cual, para no ocultar información a staff. */
export function richValueLabel(field: string, value: unknown, categoryOf?: keyof typeof CATEGORY_LABELS) {
  if (value === null || value === undefined || value === "") return "Sin especificar";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  const labels = field === "category" && categoryOf ? CATEGORY_LABELS[categoryOf] : VALUE_LABELS[field];
  return labels?.[String(value)] ?? String(value);
}
