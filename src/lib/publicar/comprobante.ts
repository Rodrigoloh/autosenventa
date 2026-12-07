import { compressPhoto } from "@/components/publish/use-photo-uploads";

const MAX_BYTES = 4 * 1024 * 1024;
const TIPOS = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
/** Marca en `ServiceCard.proofName` de un servicio con archivo ya subido. */
export const ADJUNTO = "Comprobante adjunto";

/** Comprobante privado del servicio (BR-28): PUT binario, DELETE para quitarlo. Solo lo ven el dueño y el equipo. */
export async function enviarComprobante(serviceId: string, file?: File): Promise<string | null> {
  try {
    const response = await fetch(`/api/account/service-receipt/${serviceId}`, file
      ? { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } }
      : { method: "DELETE" });
    if (response.ok) return null;
    if (response.status === 413) return "El comprobante pesa más de 4 MB.";
    if (response.status === 400) return "Ese archivo no se puede usar. Sube un PDF, JPG, PNG o WebP.";
    return "No pudimos guardar el comprobante. Inténtalo de nuevo.";
  } catch {
    return "Sin conexión. El comprobante no se guardó.";
  }
}

/** Las fotos se reducen en el teléfono para entrar en 4 MB; el PDF va tal cual. Devuelve el archivo o el error. */
export async function prepararComprobante(file: File): Promise<File | string> {
  if (!TIPOS.includes(file.type) && !/heic|heif/i.test(file.type)) return "Sube un PDF, JPG, PNG o WebP.";
  const listo = file.type === "application/pdf" ? file : await compressPhoto(file).catch(() => file);
  return listo.size > MAX_BYTES ? "El comprobante pesa más de 4 MB." : listo;
}
