# BR-25 · Perfil público y cambio de correo

Importar tipos de `@/lib/public-profile-contract`. Las lecturas y las acciones del perfil están en `@/app/public-profile/actions`. La forma pública coincide con la simulación de `design/perfil-publico`.

```ts
type PublicProfile = {
  username: string;
  displayName: string | null;
  avatar: Record<96 | 192 | 400, string> | null;
  cover: Record<1200 | 2400, string> | null;
  bio: string | null;
  city: { id: string; label: string } | null;
  instagram: string | null;
  memberSince: string;
  badges: "founder"[];
  counts: { published: number; sold: number | null };
};

getPublicProfile(username: string): Promise<PublicProfile | null>;
getMyProfile(): Promise<OwnProfile | null>;
updateFields(fields: { bio: string; cityId: string | null; instagram: string }): Promise<ProfileActionResult>;
uploadImage(kind: "avatar" | "cover", file: Blob): Promise<ProfileActionResult>;
removeImage(kind: "avatar" | "cover"): Promise<ProfileActionResult>;
moderateProfileField(username: string, field: "avatar" | "cover" | "bio", hidden: boolean, reason: string): Promise<ProfileActionResult>;
```

La lectura pública devuelve `null` si el usuario no existe o el identificador es inválido. Los campos opcionales ausentes u ocultos son `null`. La portada usa proporción 3:1. La ciudad devuelve clave INEGI y etiqueta con municipio y entidad. Instagram devuelve el usuario sin @. `memberSince` es ISO. `counts.published` cuenta anuncios visibles y `counts.sold` queda en `null` hasta BR-22. El perfil privado devuelve bio, `cityId`, Instagram, `hasAvatar`, `hasCover` y `hidden`, aun mientras el campo está oculto. Para seleccionar municipio se puede reutilizar `searchMunicipalities` de BR-23.

Las acciones devuelven `{ ok: true }` o `{ ok: false, error }`. Códigos: `AUTH_REQUIRED`, `FORBIDDEN`, `INVALID`, `NOT_FOUND`, `TOO_LARGE`, `IMAGE_TOO_SMALL`, `RATE_LIMITED`, `CONFLICT` y `UNKNOWN`. `CONFLICT` indica que otra edición reemplazó la versión leída; se puede volver a cargar el perfil antes de reintentar.

## Archivos y visibilidad

- Límite del Blob de **4 MiB**, a diferencia de los 10 MiB del mock, por el transporte del despliegue. JPEG, PNG y WebP se verifican por contenido. Se admiten hasta 25 megapíxeles y un cuadro. Para conservar la nitidez, el recorte debe alcanzar 400 × 400 en avatar y 2400 × 800 en portada. El cliente debe validar ambos archivos con el mismo límite de 4 MiB (4 194 304 bytes) antes de iniciar la carga. Importa `PROFILE_IMAGE_MAX_BYTES` de `@/lib/public-profile-contract` y aplica el límite al Blob recortado y comprimido que se envía. Muestra «La imagen debe pesar 4 MiB o menos» cuando lo exceda. Los cinco tamaños salen en WebP, sin EXIF, y únicamente se guardan los finales.
- El navegador puede usar `uploadImage` o enviar el Blob con `PUT /api/account/profile-image/{kind}` y sesión del mismo origen. La ruta devuelve el mismo resultado tipado. El titular es quien inicia la modificación. Storage sólo admite escritura mediante el servidor, que valida la sesión y el contenido. El cambio de versión es atómico en la base y conserva la anterior si hay un fallo identificable. La limpieza de objetos tras un fallo de red es de mejor esfuerzo; un error ambiguo de base conserva los objetos para evitar borrar una versión vigente.
- Las URLs públicas pasan por una ruta que valida visibilidad con cada lectura y usa `no-store`. En `next/image` usar `unoptimized` para respetar el ocultamiento sin la caché del optimizador. Si staff oculta una variante, una solicitud posterior a su URL recibe 404. Los clientes no reciben claves de Storage. Un reemplazo del titular nunca restaura el campo. Ocultar y restaurar requieren motivo y quedan auditados.

## Cambio de correo

Importar `requestEmailChange(email): Promise<ProfileActionResult>` de `@/app/cuenta/email-actions`. El éxito indica que Supabase aceptó la solicitud. La dirección sólo cambia después de confirmar en ambos correos. La ruta `/auth/confirm-email` exige pulsar el botón antes de consumir cada enlace y preserva una sesión que ya estaba abierta en el navegador.

En Supabase habilitar **Secure email change** y configurar **Change email address** con asunto **Confirma el cambio de correo en DRVN** y [esta plantilla](../supabase/templates/email-change.html). `Site URL` debe apuntar al entorno que sirve la ruta de confirmación. La pila local ya configura ambos.
