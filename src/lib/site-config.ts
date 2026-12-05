/**
 * Textos y datos que dependen de decisiones de negocio (docs/design/contenido/paginas-informativas.md, §7).
 * Lo que está vacío o en `false` no se muestra: las frases que lo mencionan se omiten.
 */
export const siteConfig = {
  /** [DECIDIR] Correo de soporte. Vacío: no se muestran las frases que lo mencionan. */
  supportEmail: "",
  /** Provisional (DECIDIR 1): costo de publicar. */
  publishCost: "Publicar es gratis durante el lanzamiento.",
  /** Provisional (DECIDIR 2): plazo de revisión. */
  reviewTime: "menos de 48 horas hábiles",
  /** Cuenta de Instagram de DRVN (footer). */
  instagram: "drvnmarket",
  /** Funciones que los textos mencionan y que todavía no están en producción. */
  features: {
    /** Botón «Contactar al vendedor» y relevo por correo (BR-01): hoy solo existe en /dev/ui. */
    contactRelay: false,
    /** Guardados (BR-16, entrega A4). */
    saved: false,
    /** Correos al vendedor cuando su anuncio se publica o se piden cambios. */
    reviewEmails: false,
    /** La bitácora acompaña al auto cuando cambia de dueño dentro de DRVN. */
    historyTransfer: false,
    /** «Recibe la selección de la semana» en el footer: falta el envío de correos. */
    newsletter: false,
    /**
     * Edición del perfil público (/cuenta/perfil y su entrada en el menú). Sale con BR-25: apagado salvo que
     * NEXT_PUBLIC_FEATURE_PERFIL=1 (no configurado en producción).
     */
    profileEditing: process.env.NEXT_PUBLIC_FEATURE_PERFIL === "1",
    /**
     * Programa de acceso de vendedores (BR-24): solicitud, invitaciones, cola de staff, insignia y cupos.
     * Arranca deshabilitado: solo con NEXT_PUBLIC_FEATURE_ACCESO=1.
     */
    sellerAccess: process.env.NEXT_PUBLIC_FEATURE_ACCESO === "1",
  },
} as const;

export const supportMailto = siteConfig.supportEmail ? `mailto:${siteConfig.supportEmail}` : null;
