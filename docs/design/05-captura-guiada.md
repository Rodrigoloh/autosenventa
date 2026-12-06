# Captura guiada (BR-30, frontend)

- **Rama:** `design/captura-guiada`, sobre `integration/release-3b` (`1965075`). No se tocó `supabase/`.
- **Spec:** [captura/README.md](captura/README.md). En la interfaz no se menciona IA: el botón dice «Leer».

## Qué hay

| Parte | Dónde |
|---|---|
| Lector por reglas, porte a TypeScript de `lector.js` con la misma API (`leer`) | `src/lib/captura/lector.ts` |
| Adaptador del lector a los campos de BR-28 (el lector no conoce el esquema) | `src/lib/captura/a-br28.ts` |
| Tomas (claves del enum `listing_photo_shot`), portada por omisión y siguiente sin toma | `src/lib/captura/tomas.ts` |
| Revisión de calidad: resolución, brillo y foto movida | `src/lib/captura/calidad.ts` y `analizar.ts` |
| Historia guiada: plantilla en primera persona | `src/lib/captura/historia.ts` |
| Contrato local de BR-30, con TODO | `src/lib/captura/contrato-br30.ts` |
| Cámara con silueta por toma | `src/components/publish/camara-guiada.tsx` y `public/captura/*.svg` |
| Etiquetador de un toque | `src/components/publish/etiquetador.tsx` |
| Paso 2 reemplazado: sin cámara nativa ni la guía anterior | `src/components/publish/step-photos.tsx` |
| «Pega tu descripción» con «Lo que leí» (paso 1) y chip DETECTADO en cualquier campo | `pega-descripcion.tsx` y `detectado.tsx` |

### Comportamiento
- **Fotos:**
  - En el celular hay «Tomar fotos» (cámara dentro del sitio, trasera, en orden Frente ¾ → Perfil → Trasera → Interior → Tablero con km → Motor y luego Extras) y «Elegir de galería».
  - En escritorio, «Subir fotos» o arrastrar.
  - Si la cámara no abre (sin permiso, sin cámara o sin HTTPS), se abre la galería con «Elige tus fotos de la galería.», sin mensaje de error.
- **Lote:**
  - Tres trabajos a la vez.
  - Cada foto se reduce a 2400 px en JPEG 0.88, con miniatura de 768 px para la interfaz y el aviso «Cargando N de M».
  - Si el navegador no abre una HEIC, avisa «cámbiala a JPG» y sigue con las demás.
- **Etiquetador:**
  - Abre solo al terminar un lote con fotos sin toma.
  - Chips con las 6 tomas clave más Llantas, Detalle, Defecto y Otra; un toque etiqueta y pasa a la siguiente sin toma.
  - Desde ahí se marca la portada y se mueve o quita la foto. En escritorio, ← y → cambian de foto y Esc cierra.
  - Cada miniatura muestra su toma y abre el etiquetador.
- **Portada:** la elegida; si no hay, Frente ¾; si no, la primera.
- **Calidad:** solo avisos en la miniatura y en el etiquetador; nunca bloquea. Umbral calibrado en la spec.
- **DETECTADO:**
  - Solo se llenan campos vacíos. El chip va en naranja, DM Mono de 9 px, con borde acento tenue y la línea «Leído de "…"».
  - Al editar el campo, el chip se quita y el campo cuenta como corregido.
  - La historia leída queda como borrador marcado en el paso 3. El texto pegado no se guarda.
- **Historia guiada (paso 3):**
  - Cómo llegó a ti, dueños, uso, qué le has hecho y por qué lo vendes. Reemplaza a la sección «Propiedad» y escribe en los mismos campos, sin duplicarlos.
  - «Armar borrador» pide confirmación si ya había historia.

## Pruebas
- `tests/captura-lector.test.ts`:
  - Los 6 casos de `lector.casos.json` dan exactamente lo esperado: los campos detectados son esos y ninguno más.
  - El porte devuelve lo mismo que `lector.js` en todos los casos.
- `tests/captura-a-br28.test.ts`: el adaptador. `tests/captura-historia.test.ts`: la plantilla.
- `e2e/listing-photos.spec.ts` y `e2e/listing-review.spec.ts` actualizados al paso nuevo.
- **Recorrido:** `node .local-publicar/captura.mjs` (fuera de Git) contra la pila `drvn-publicar`, a 390 y 1440. Usa la cámara falsa de Chromium con un cuadro de video de un Golf. Hace 27 comprobaciones, cuyo resultado queda en [capturas/captura-guiada/recorrido.json](capturas/captura-guiada/recorrido.json).

## Pendiente de backend (BR-30, `backend/br-30` @ `9ef120f`)
`docs/BR30_CONTRATO_CC.md` todavía no existe en la rama. Se usaron los nombres del código de Codex y se dejó `TODO(BR-30)` en cada punto:

1. **`shot` al finalizar:** `finalizePhotoUploadAction(reservationId, shot)`. Hoy la toma vive en el navegador (`publish-local`, `tomas`).
2. **Orden, portada y tomas en lote:** `setListingPhotoLayoutAction` debe llamar a `set_listing_photo_layout(target_listing_id, photos[{id, shot}], cover_id)`. Hoy usa `reorder_listing_photos` y `set_listing_photo_cover`, y la toma no se guarda.
3. **Leer `shot`:** `getPrivateListingPhotos` → `WizardPhoto.shot`. La interfaz ya lo prefiere a lo local.
4. **`capture_meta`:** el guardado automático ya envía el JSON con las 5 claves (máximo 8 KB). El esquema de esta rama lo descarta hasta integrar `listingDraftSchema.capture_meta`.
5. **Puntaje `photos`:** con BR-30 pasa a «Tomas clave». Hay que pasar `shots` a `evaluatePublishDraft` desde el paso 2.
6. **Sin backend:** el texto pegado no se envía ni se guarda.

## Créditos de las fotos de las capturas
VW Golf Mk7, Wikimedia Commons, CC BY-SA 4.0, autor Dinkun Chen: «VOLKSWAGEN GOLF (Mk7, Typ 5G) China» (1, 5, 6, 8, 9, 10, 24, 34, 38, 41, 49, 50, 52, 66 y 71) y «VOLKSWAGEN GOLF GTI (Mk7, Typ 5G) MACAU». Para las capturas de avisos se redujeron, oscurecieron o barrieron a propósito.
