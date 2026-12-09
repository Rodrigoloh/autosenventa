# Publicar en 7 pasos

- **Fecha:** 2026-12-05
- **Rama:** `design/publicar-pasos`, sobre `origin/integration/release-3` (`2efda76`). `design/panel-staff` todavía no estaba rebasada sobre release-3.
- **Estado:** listo para revisión de Diseño. No integrado a `main`.
- **Backend:** conectado al contrato final de BR-28 (`docs/BR28_CONTRATO_CC.md`, `backend/br-28` @ `2f03519`). Ya no hay nada simulado. No se tocó `supabase/`.

## Qué cambió

La página larga de edición (`listing-form`, `rich-listing-form` y el panel de preparación) se reemplazó por un asistente en `/cuenta/anuncios/[id]/editar`. Se diseñó primero a 390 px.

| Paso | Contenido |
|---|---|
| 1 El auto | Marca y modelo en hoja inferior con buscador, sugerencias y «Usar "X"». Versión, año, km o millas, precio, ubicación, transmisión. Ficha técnica, colores y categoría como recomendados |
| 2 Fotos | «Tomar foto» y «Elegir de la galería». Guía de seis tomas con siluetas. Compresión en el teléfono, avance por foto y reintentos. Tocar: portada, mover o quitar. Mantener presionado: arrastrar |
| 3 Historia | Historia con contador de 120 y un ejemplo. Desde cuándo es tuyo (calendario de mes), número de dueños, cómo llegó a ti y por qué lo vendes |
| 4 Mantenimiento | Servicios como tarjetas. La hoja pide fecha (calendario), km o millas, descripción de 200 y comprobante Sí/No con archivo |
| 5 Detalles y modificaciones | «¿Tiene problemas conocidos?» y «¿Tiene modificaciones?» con Sí/No. Con Sí, tarjetas con tipo en español, descripción y foto opcional. Originalidad, equipamiento y videos |
| 6 Documentos | Factura, origen, emplacado, tenencias, verificación, tarjeta de circulación, seguro, llaves, NIV y las cuatro declaraciones |
| 7 Revisar y enviar | Resumen por paso con ✓ o lo que falta enlazado al campo, puntaje y sugerencias, vista previa y «Enviar a revisión» |

- **Navegación:** «Paso N de 7» con barra delgada arriba y barra fija abajo con «Atrás» y «Siguiente», con zona segura. Se puede saltar entre pasos desde la hoja «Pasos» (móvil) o la columna izquierda (escritorio).
- **Guardado:** automático 1.2 s después del último cambio, al cambiar de paso y al salir. Muestra «Guardado hace N s». Si la red falla, reintenta cada 5 s.
- **Menú ⋯:** Vista previa, Guardar y salir y Eliminar borrador. Para eliminar hay que escribir ELIMINAR. Ya no hay eliminar en medio del formulario.
- **Mis anuncios:** los borradores muestran «Continuar donde te quedaste · Paso N» y el mismo puntaje del asistente en lugar de «Información completada».
- **Vista previa:** ya no tiene «Enviar a revisión»; enlaza al paso 7.
- **Pantalla completa en el celular:** el asistente oculta el encabezado del sitio y la barra inferior. En escritorio conserva el encabezado.
- **«Cómo publicar» y Preguntas frecuentes:** «Mínimo 6» fotos.

## Mínimos y puntaje (BR-28 final)

- Mínimos y puntaje vienen de `@/lib/br28-draft` (`draftReadiness`, `draftCompleteness`), compartido con el servidor: el asistente evalúa el borrador en cada tecla con los pesos de `getListingCompletenessWeights()`. Mínimos = 40, recomendados = 60.
- Marca y modelo libres en `brand_text` / `model_text`. Sí/No en `has_known_issues` / `has_modifications`; el texto legado da `null`.
- Defectos con las diez claves en `listing_flaws.category`. Origen en `legal_origin`, emplacado en `registration_region`.
- `last_step` en `listings`: «Continuar donde te quedaste» funciona en cualquier dispositivo.
- Comprobantes: `PUT/GET/DELETE /api/account/service-receipt/:serviceId` (PDF/JPEG/PNG/WebP, 4 MiB; las imágenes se comprimen antes). Los servicios conservan su UUID.
- Catálogo: `sort=most_complete` y puntajes públicos con `get_public_listing_scores`; distintivo «Ficha completa» con 90 o más.
- En el navegador solo queda la unidad km/millas y las declaraciones (se registran al enviar con la versión `2026-07-20-v1`).
