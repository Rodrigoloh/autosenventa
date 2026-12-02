"use client";

import type { ComponentProps } from "react";
import { OPEN_PHOTO_EVENT } from "./photo-lightbox";

/** Abre el visor en una foto. Enfoca el botón antes, para que Safari también devuelva el foco al cerrar. */
export function OpenPhotoButton({ photoId, ...props }: { photoId: string } & Omit<ComponentProps<"button">, "type" | "onClick">) {
  return (
    <button
      {...props}
      type="button"
      onClick={(event) => {
        event.currentTarget.focus();
        window.dispatchEvent(new CustomEvent(OPEN_PHOTO_EVENT, { detail: photoId }));
      }}
    />
  );
}
