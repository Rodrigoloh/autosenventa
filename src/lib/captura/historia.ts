/** Historia guiada: arma un borrador en primera persona usando solo las respuestas del vendedor. */
export type RespuestasHistoria = { llegada: string; duenos: string; uso: string; hecho: string; venta: string };

const DUENOS: Record<string, string> = {
  "1": "Soy su único dueño.",
  "2": "Soy su segundo dueño.",
  "3": "Soy su tercer dueño.",
  "4+": "Ha tenido cuatro dueños o más.",
};

const limpio = (value: string) => value.trim().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
const mayuscula = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const minuscula = (value: string) => value.charAt(0).toLowerCase() + value.slice(1);
const frase = (value: string) => `${mayuscula(value)}.`;

export function armarHistoria(r: RespuestasHistoria): string {
  const partes: string[] = [];
  const llegada = limpio(r.llegada);
  if (llegada) partes.push(frase(llegada));
  if (DUENOS[r.duenos]) partes.push(DUENOS[r.duenos]);
  const uso = limpio(r.uso);
  if (uso) partes.push(/^(lo|la|le|me|mi|es|está|esta|casi|sólo|solo|nunca|siempre)\b/i.test(uso) ? frase(uso) : `Lo uso ${minuscula(uso)}.`);
  const hecho = limpio(r.hecho);
  if (hecho) partes.push(/^(le|lo|he|en)\b/i.test(hecho) ? frase(hecho) : `Le he hecho ${minuscula(hecho)}.`);
  const venta = limpio(r.venta).replace(/^porque\s+/i, "");
  if (venta) partes.push(`Lo vendo porque ${minuscula(venta)}.`);
  return partes.join(" ");
}
