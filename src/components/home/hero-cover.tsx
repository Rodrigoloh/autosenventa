// Portada del hero (LCP). Escritorio y móvil se renderizan juntos y uno queda en display:none,
// así que cada portada lleva un <source> que, en el ancho contrario, apunta a un GIF vacío en línea:
// cada pantalla descarga solo su versión, sin carga diferida y con prioridad alta.
const VACIO = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
export const MEDIA_ESCRITORIO = "(min-width: 64rem)";
export const MEDIA_MOVIL = "(max-width: 63.99rem)";

export function HeroCover({ src, alt, para }: { src: string; alt: string; para: "escritorio" | "movil" }) {
  return (
    <picture>
      <source media={para === "escritorio" ? MEDIA_MOVIL : MEDIA_ESCRITORIO} srcSet={VACIO} />
      {/* eslint-disable-next-line @next/next/no-img-element -- <picture> con media; las fotos ya van sin optimizar */}
      <img src={src} alt={alt} loading="eager" fetchPriority="high" decoding="async" data-hero-portada={para}
        className="absolute inset-0 size-full object-cover" />
    </picture>
  );
}
