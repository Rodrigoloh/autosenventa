import { redirect } from "next/navigation";

/** La edición del perfil (BR-25) vive en Mi cuenta, junto a la vista del perfil. */
export default function ProfileEditPage() {
  redirect("/cuenta?editar=1");
}
