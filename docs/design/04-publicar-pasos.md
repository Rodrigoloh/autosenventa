# Publicar en 7 pasos

- **Fecha:** 2026-12-05
- **Rama:** `design/publicar-pasos`, sobre `origin/integration/release-3` (`2efda76`). `design/panel-staff` todavía no estaba rebasada sobre release-3.
- **Estado:** listo para revisión de Diseño. No integrado a `main`.
- **Backend:** BR-28 (mínimos, `getListingReadiness` y `getListingCompleteness`) lo hace Codex. Mientras llega, todo el puntaje y los mínimos son **simulados** en la app, con la forma del contrato. No se tocó `supabase/`.

## Qué cambió

La página larga de edición (`listing-form`, `rich-listing-form` y el panel de preparación) se reemplazó por un asistente en `/cuenta/anuncios/[id]/editar`. Se diseñó primero a 390 px.

| Paso | Contenido |
|---|---|
| 1 El auto | Marca y modelo en hoja inferior con buscador, sugerencias y «Usar "X"». Versión, año, km o millas, precio, ubicación, transmisión. Ficha técnica, colores y categoría como recomendados |
| 2 Fotos | «Tomar foto» y «Elegir de la galería». Guía de seis tomas con siluetas. Compresión en el teléfono, avance por foto y reintentos. Tocar: portada, mover o quitar. Mantener presionado: arrastrar |
| 3 Historia | Historia con contador de 120 y un ejemplo. Desde cuándo es tuyo (calendario de mes), número de dueños, cómo llegó a ti y por qué lo vendes |
| 4 Mantenimiento | Servicios como tarjetas. La hoja pide fecha (calendario), km o millas, descripción de 200 y comprobante Sí/No con archivo |
| 5 Detalles y modificaciones | «¿Tiene problemas conocidos?» y «¿Tiene modificaciones?» con Sí/No. Con Sí, tarjetas con tipo en español, descripción y foto opcional. Originalidad, equipamiento y videos |
| 6 Documentos | Factura, origen, emplacado, tenencias, llaves, NIV y las cuatro declaraciones |
| 7 Revisar y enviar | Resumen por paso con ✓ o lo que falta enlazado al campo, puntaje y sugerencias, vista previa y «Enviar a revisión» |

- **Navegación:** «Paso N de 7» con barra delgada arriba y barra fija abajo con «Atrás» y «Siguiente», con zona segura. Se puede saltar entre pasos desde la hoja «Pasos» (móvil) o la columna izquierda (escritorio).
- **Guardado:** automático 1.2 s después del último cambio, al cambiar de paso y al salir. Muestra «Guardado hace N s». Si la red falla, reintenta cada 5 s.
- **Menú ⋯:** Vista previa, Guardar y salir y Eliminar borrador. Para eliminar hay que escribir ELIMINAR. Ya no hay eliminar en medio del formulario.
- **Mis anuncios:** los borradores muestran «Continuar donde te quedaste · Paso N» y el mismo puntaje del asistente en lugar de «Información completada».
- **Vista previa:** ya no tiene «Enviar a revisión»; enlaza al paso 7.
- **Pantalla completa en el celular:** el asistente oculta el encabezado del sitio y la barra inferior. En escritorio conserva el encabezado.
- **«Cómo publicar» y Preguntas frecuentes:** «Mínimo 6» fotos.

## Mínimos y puntaje

**Obligatorio** solo en: marca, modelo, año, km, precio, ubicación, transmisión, 6 fotos, historia de 120 caracteres o más, las dos preguntas Sí/No (con Sí, al menos una tarjeta con descripción) y las declaraciones. Todo lo demás dice **Recomendado** y no bloquea.

El puntaje (`src/lib/listing-completeness.ts`) da 60 puntos por los mínimos y 40 por lo recomendado:

| Recomendado | Puntos |
|---|---:|
| Al menos un servicio | 10 |
| 12 fotos o más | 6 |
| Documentos: factura (3) y tenencias (2) | 5 |
| Ficha técnica: motor, combustible, carrocería y tracción (1 c/u) | 4 |
| Cómo llegó a ti, 60 caracteres o más | 4 |
| Colores: exterior (2) e interior (1) | 3 |
| Tres elementos de equipamiento | 3 |
| Un video | 3 |
| Por qué lo vendes | 2 |

- La cabecera siempre dice «Tu ficha está al N %».
- En el paso 7, cada sugerencia dice cuánto suma («+10 si agregas tus servicios») y lleva al campo.
- «Enviar a revisión» se activa con los mínimos. Si falta algo, el botón se ve inactivo y al tocarlo lleva al primer faltante.
- Con menos de 85: «Con más información tu auto puede salir en destacados», sin bloquear.
- Con 90 o más: distintivo **«Ficha completa»** (punto + DM Mono, utilidad `badge`) en las tarjetas del catálogo y en el detalle. El punto usa `exito`; **confirmar** si se prefiere `hueso` como «Destacado».
- `/autos` agrega el orden **«Más completos»**.

## Errores

- El paso con faltantes lleva un punto en `peligro` en la lista de pasos, después de visitarlo o de intentar avanzar.
- Al tocar «Siguiente» o «Enviar» con algo faltante, la página baja al primer campo con error, lo marca en `peligro` y explica en una frase qué falta («A la historia le faltan 37 caracteres»). Se queda en el paso.

## Campos

- Ningún texto usa códigos, «|», fechas escritas a mano ni «yes/no».
- Opciones cortas como botones segmentados (km/millas, Sí/No, transmisión, combustible, carrocería, tracción, dueños, tenencias, llaves).
- Año, km y precio con `inputmode="numeric"`. Km y precio muestran separador de miles mientras se escribe. **El año no**, porque «1,994» se lee mal.
- Fechas con el calendario nativo (`type="date"` y `type="month"`).
- `enterkeyhint="next"` en los campos; «done» en los que agregan un elemento.
- Campos de 16 px (iOS no hace zoom) y objetivos de 48 px como mínimo.
- **Teclado:** al enfocar un campo, si queda bajo el teclado o la cabecera, se centra. Con el teclado abierto se oculta la barra fija para que no tape el campo.

## Recorrido y capturas

`node .local-publicar/recorrido.mjs` (fuera de Git) recorre el flujo completo a 390 × 844 contra una pila local propia (`drvn-publicar`, puertos 576xx) con release-3 completo. El teclado se simula reduciendo la ventana a 508 px de alto con un campo enfocado, como hace Android. El resultado de cada comprobación está en [capturas/publicar-pasos/recorrido.json](capturas/publicar-pasos/recorrido.json) y las capturas en [capturas/publicar-pasos](capturas/publicar-pasos).

## Diferencias esperadas con el servidor actual

Hoy `submit_listing_for_review` exige más que los mínimos nuevos: 8 fotos, historia de propiedad de 60, mantenimiento de 40, categoría, color, carrocería y combustible. Un anuncio que cumple los mínimos del asistente recibe del servidor la lista de lo que le falta, y el paso 7 la muestra. **Se corrige con BR-28.**

## Para BR-28

El adaptador simulado tiene la forma `ListingCompletenessAdapter` de `src/lib/listing-completeness.ts`:

```ts
getListingReadiness(listingId): Promise<{ ready: boolean; missing: { step: 1..7; field: string; message: string }[] }>
getListingCompleteness(listingId): Promise<{ score: number; suggestions: { step; field; points; label }[] }>
```

`field` es la clave del campo en el asistente (`brand`, `photos`, `story`, `hasIssues`, `flaws`…); la UI la convierte en enlace. Al llegar BR-28 se reemplazan:

- `evaluatePublishDraft` en el asistente (hoy calcula en el cliente con el borrador sin guardar; BR-28 debería aceptar el borrador actual o el asistente pedirá el puntaje después de cada guardado).
- `src/lib/listing-completeness-mock.server.ts` (tarjetas, detalle, Mis anuncios y «Más completos»).
- El orden «Más completos» de `marketplace-queries.ts`, que hoy lee todos los ids filtrados y ordena en la app. Necesita `sort_order = 'complete'` en `get_marketplace_catalog`.

Lo que hoy se guarda **solo en el navegador** (`src/lib/publish-local.ts`) y necesita columna:

| Dato | Uso |
|---|---|
| Paso donde se quedó | «Continuar donde te quedaste» en otro dispositivo |
| Marca y modelo escritos a mano | «Usar "X"»; hoy se pierden para el servidor (`brand_id` queda vacío) |
| Origen (nacional, importado, fronterizo) y estado de emplacado | Paso 6 |
| Unidad de km o millas | El servidor guarda km; se convierte al guardar |
| Comprobante del servicio | Hoy solo se conserva el nombre del archivo; el archivo necesita BR-09 |
| Declaraciones aceptadas antes de enviar | Hoy se envían al final, como antes |
| Guía de tomas (qué foto cubre cada toma) | Se relaciona con el pie de foto de BR-12 |

Otros puntos:

- **«¿Tiene problemas conocidos?» y «¿Tiene modificaciones?»** se guardan hoy como el texto `known_issues` / `modifications` («Ninguno», «Sin modificaciones» o un renglón por tarjeta), que es lo que revisa el servidor. Conviene un booleano explícito.
- **Tipos de defecto:** el selector usa los diez tipos de modificación. `listing_flaws.category` tiene otros seis; el asistente guarda la categoría aproximada y el tipo elegido en `title`. Conviene unificar.
- **Guardado:** el asistente usa una acción nueva (`publish-actions.ts`) que recibe datos estructurados y llama a `save_listing_rich`, como pedía BR-04, pero en dos pasos (datos básicos y ficha). Sigue reemplazando todas las secciones y los servicios cambian de id en cada guardado.

## Pendiente

- Los e2e `e2e/listing-drafts.spec.ts`, `e2e/listing-review.spec.ts` y `e2e/user-identity-review.spec.ts` recorren la página de edición anterior y van a fallar. Hay que reescribirlos sobre el asistente (el recorrido de `.local-publicar/recorrido.mjs` sirve de base) o adaptarlos cuando llegue BR-28.
- En las capturas de página completa la barra fija aparece a media altura: es efecto de la captura, no de la interfaz.
