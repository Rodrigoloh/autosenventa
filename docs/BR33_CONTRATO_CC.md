# BR-33 · Contrato para CC

## Envío y puntaje

`get_listing_readiness(target_listing_id, target_attestations)` devuelve `canSubmit` según los mínimos BR-28: marca, modelo, año, km, precio, ubicación, transmisión, seis fotos finalizadas, historia de 120 caracteres, declaraciones de problemas/modificaciones y las cuatro declaraciones de envío. Una respuesta afirmativa de problemas o modificaciones requiere al menos una fila. Mostrar aparte `operationalCodes` (propiedad, estado, acceso vendedor, username e integridad de los medios). Los controles operativos vigentes de `submit_listing_for_review` se mantienen. Ningún umbral de puntaje participa en submit.

| Grupo | Puntos base |
| --- | ---: |
| Marca, modelo, año, km, precio, ubicación y transmisión | 3 cada uno |
| Seis fotos, historia, respuesta de problemas y respuesta de modificaciones | 7, 6, 3, 3 |
| Servicios fechados, comprobante, situación legal y documentos | 8, 9, 10, 6 |
| Motor, tracción y colores | 5, 3, 3 |
| Tomas clave y recomendadas | 8 y 2 |
| Detalle de problemas y modificaciones | 3 y 3 |

La tabla muestra los pesos predeterminados. El antiguo peso de video (4) se suma al comprobante (antes 5). Se añade un bonus de hasta 4 por video subido y verificado, con `score = min(100, base + bonus)`. Los enlaces antiguos no suman bonus. Una respuesta negativa coherente da el mismo crédito que un detalle completo. `not_applicable` vale como respuesta completa donde existe esa opción documental. «Original/sin modificaciones» se envía como `has_modifications:false` y sin filas de modificación. «Ficha completa» desde 90 y filtro de puntaje editorial desde 85. El filtro editorial también conserva sus requisitos de publicación y galería.

La galería permite 20 fotos. Reserva/finalización cuentan las 20 plazas y Storage exige una reserva válida. El firmador no corta a 10. El 10 encontrado es el límite por imagen de 10 MiB.

## Video

- Un archivo nuevo por anuncio. MP4 (`video/mp4`) o MOV (`video/quicktime`), hasta 60 segundos y 200 000 000 bytes. Se conservan los links heredados únicamente de lectura.
- Dueño de un borrador editable: `rpc("reserve_listing_video", {target_listing_id: id, target_mime: file.type})` devuelve una fila `{video_id, object_path}`. Subir al bucket privado `listing-videos`, ruta `object_path`, con la sesión del dueño y `upsert:false`. Para archivos grandes usar una subida resumible de Storage con la misma ruta y tipo. La configuración global de Storage del entorno debe permitir al menos 200 MB.
- Llamar `finalizeListingVideoAction(video_id)` tras subir. El servidor comprueba los bytes y llama a ffprobe para validar el contenedor, la pista de video y la duración antes del RPC exclusivo de servicio `finalize_listing_video(target_video_id, requester_id, verified_duration)`. El runtime debe tener ffprobe instalado o indicar su ruta en `DRVN_FFPROBE_PATH`, almacenamiento temporal y tiempo de ejecución suficiente.
- Quitar: `removeListingVideoAction(listingId)` desvincula y elimina el archivo. La desvinculación retira el acceso a nuevas URLs de inmediato. URLs ya firmadas vencen a los 120 segundos. Retirar una reserva pendiente usa la misma acción.
- Leer: `getListingVideoUrlAction(listingId)` devuelve una URL firmada de 120 s o null. Dueño y staff pueden ver videos finalizados antes de publicar. La ficha pública firma únicamente si el anuncio está publicado y la última presentación tiene una decisión aprobada. Reproducir con `<video controls>`. MOV puede depender de los codecs del navegador.
- Omitir `listing_videos` de `save_listing_rich`. Si un cliente legado lo envía, los enlaces existentes se conservan y los enlaces nuevos se rechazan.

```ts
const { data: reservation, error } = await supabase
  .rpc("reserve_listing_video", { target_listing_id: listingId, target_mime: file.type })
  .single();
if (error) throw error;
const upload = await supabase.storage.from("listing-videos")
  .upload(reservation.object_path, file, { contentType: file.type, upsert: false });
if (upload.error) throw upload.error;
await finalizeListingVideoAction(reservation.video_id);
```
