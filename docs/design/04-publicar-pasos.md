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
| 6 Documentos | Factura, origen, emplacado, tenencias, verificación, tarjeta de circulación, seguro, llaves, NIV y las cuatro declaraciones |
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

El puntaje (`src/lib/listing-completeness.ts`) simula la distribución inicial de BR-28 (rama `backend/br28-product-contracts`). Los mínimos no suman puntos: un anuncio que solo cumple los mínimos queda en 15 (el «No» explícito en problemas y modificaciones).

| key | Recomendado | Puntos |
|---|---|---:|
| `datedServices` | Servicios con fecha no futura y descripción: 10 por uno y 5 por un segundo distinto | 15 |
| `photos` | 12 fotos o más | 15 |
| `serviceReceipts` | Algún servicio con comprobante disponible | 10 |
| `legalStatus` | 2 por cada uno: factura, origen, emplacado, tenencias y verificación | 10 |
| `documents` | 5 por tarjeta de circulación y 5 por seguro («No» o «No aplica» también cuentan) | 10 |
| `engine` | Motor | 10 |
| `defects` | «No», o «Sí» con todas las tarjetas descritas | 8 |
| `modifications` | Lo mismo para modificaciones | 7 |
| `drivetrain` | Tracción | 5 |
| `colors` | 3 por el exterior y 2 por el interior | 5 |
| `video` | Un video | 5 |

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

### Contrato adoptado

Los tipos de `src/lib/listing-completeness.ts` son los de la rama `backend/br28-product-contracts`, sin cambios: `ListingReadiness { canSubmit, items: { key, label, level, satisfied, hint }[] }` y `ListingCompleteness { score, breakdown: { key, label, points, earned, hint }[] }`. `PublicListingSummary.completenessScore` y el orden `most_complete` («Más completos») también siguen el contrato. Mientras tanto se simula con `draftReadiness` y `draftCompleteness` en el asistente, y con `listing-completeness-mock.server.ts` en tarjetas, detalle, Mis anuncios y catálogo.

El contrato no trae paso ni campo. La UI los obtiene de `key` con `READINESS_TARGETS` y `SCORE_TARGETS` (`wizardIssues` y `wizardSuggestions`). Una clave desconocida cae en el paso 7 con su `hint` o su `label`, sin romper la pantalla.

### Lo que la UI necesita de Codex

1. **Claves de los obligatorios.** El contrato fija las del puntaje pero no las de readiness. El asistente espera estas: `brand`, `model`, `year`, `mileage`, `price`, `location`, `transmission`, `photos`, `story`, `knownIssuesAnswer`, `knownIssuesRows`, `modificationsAnswer`, `modificationsRows`, `attestations` y `publicUsername`. Las dos `…Rows` solo aparecen con «Sí».
2. **`hint` como frase lista para mostrar.** El asistente la muestra tal cual junto al campo («A la historia le faltan 37 caracteres.», «Agrega 4 fotos más; el mínimo es 6.»). Si va a cambiar con el dato, debe calcularse en el servidor.
3. **Evaluar el borrador sin guardar.** El asistente recalcula en cada tecla. Hace falta que `getListingReadiness` / `getListingCompleteness` acepten el borrador en curso, o una función pura compartida, porque pedirlos después de cada guardado deja el puntaje 1–2 s atrasado.
4. **Marca y modelo libres.** BR-28 pide «marca y modelo válidos y relacionados». El asistente ofrece «Usar "X"» («Lo revisaremos antes de publicar») y hoy cuenta ese texto como elegido. Hace falta una columna (`custom_brand`, `custom_model`) y que readiness lo acepte como pendiente de revisión de staff, o quitar la opción.
5. **Sí/No persistidos.** BR-28 pide `true | false | null`. Hoy el asistente lo deduce del texto `known_issues` / `modifications` («Ninguno», «Sin modificaciones»), y un texto anterior al asistente se lee como «Sí» con una tarjeta. Al llegar la columna, el texto legado debe dar `null`, no «Sí», como dice el contrato.
6. **Tipos de defecto.** El selector usa los diez tipos de `listing_modifications.category` (Motor, Suspensión…). `listing_flaws.category` tiene otros seis (exterior, mecánico…). Hoy el tipo viaja en `title`. Conviene que `listing_flaws` acepte los mismos diez.
7. **Origen y emplacado.** Puntúan en `legalStatus`, pero no tienen columna: hoy viven en el navegador y el servidor los ve vacíos, así que en el catálogo `legalStatus` llega a 6 de 10 como máximo. Verificación, tarjeta de circulación y seguro **sí** se guardan, en `emissions_status`, `registration_card` e `insurance_current`.
8. **Declaraciones con versión.** Hoy se marcan en el navegador y se registran al enviar. Si BR-28 las registra «con su versión al enviar», no hace falta columna; solo confirmar la versión vigente.
9. **Paso donde se quedó.** Hoy está en el navegador. Para «Continuar donde te quedaste» en otro dispositivo hace falta `last_step` en `listings`.
10. **Comprobante del servicio.** El contrato lo trata como declaración (`document_available`) y BR-09 sigue en pausa. El asistente guarda el Sí/No; el archivo elegido solo conserva su nombre en el navegador y no se sube.
11. **Unidad de km o millas.** El servidor guarda km y el asistente convierte al guardar. La unidad original sigue en el navegador hasta BR-26.
12. **Servicios con id estable.** `save_listing_rich` reemplaza todas las filas y los servicios cambian de id en cada guardado automático. Para no recalcular `datedServices` sobre duplicados conviene un upsert por id.

## Pendiente

- `e2e/listing-drafts.spec.ts`, `e2e/listing-review.spec.ts` y `e2e/user-identity-review.spec.ts` ya recorren el asistente y pasan contra la pila local (5 pruebas). Cuando llegue BR-28 hay que revisar en `listing-review` que el servidor acepte el anuncio con los mínimos nuevos.
- En las capturas de página completa la barra fija aparece a media altura: es efecto de la captura, no de la interfaz.
