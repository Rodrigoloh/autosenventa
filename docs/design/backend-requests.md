# Solicitudes para backend

- **De:** Diseño y frontend
- **Para:** Codex, a través de Rodrigo
- **Base revisada:** `25b7605`

Las formas propuestas son un punto de partida; Codex define el esquema y los permisos finales. Nada de esto se ha implementado en `design/auditoria`.

**Prioridad:** P0 bloquea una tarea principal; P1 bloquea una fase o parte de ella; P2 es una mejora.

| ID | Solicitud | Prioridad | Fase | Estado |
|---|---|---|---|---|
| BR-00 | Datos de ejemplo y acceso a la pila aislada | P1 | 1–2 | Nueva |
| BR-01 | Contacto con el vendedor | P0 | 2B | Canal aprobado; lista para definir el contrato |
| BR-02 | Conservar el destino después del registro | P1 | 4A | Nueva |
| BR-03 | Resultado de las acciones de conversación y moderación | P1 | 3 | Nueva |
| BR-04 | Guardado estructurado de la ficha enriquecida | P1 | 4B | Nueva |
| BR-05 | Versiones para comparar en la revisión | P1 | 5A | Nueva |
| BR-06 | Datos completos y portada en el perfil | P1 | 2A | Nueva |
| BR-07 | Variantes de imagen y caché segura | P1 | 2A y 2B | Nueva |
| BR-08 | Catálogo filtrado y paginado | P1 | 2A | Nueva |
| BR-09 | Documentos y comprobantes privados | — | 4C y 5B | **En pausa; fuera del lanzamiento** |
| BR-10 | Contrato de Spots para la UI | P1 | 7 | Cubierta en parte por `a211982`; faltan BR-10.1 a BR-10.10 |
| BR-11 | Imagen para compartir cada anuncio | P2 | 6 | Nueva |
| BR-12 | Encuadre (P1); categoría y pie de foto (P2) | P1 / P2 | 2A | Encuadre para espacios editoriales y la portada 21:9 |
| BR-13 | Número público de anuncio | — | — | **Descartada por ahora; no implementar** |
| BR-14 | Cita del propietario | P2 | 2B y 4B | **Aprobada** |
| BR-15 | Fecha y color en los datos públicos | P2 | 2A y 2B | Nueva |
| BR-16 | Guardados de anuncios | P1 | Web móvil | Aprobada |
| BR-17 | Conteos facetados y total en vivo | P1 | Web móvil | Aprobada; implementar con BR-08 |
| BR-18 | Sugerencias de marcas y modelos | P2 | Web móvil | Aprobada; depende de BR-17 |
| BR-19 | Auto de la semana y Destacados | P2 | Web móvil | Manual aprobada, ampliación propuesta |
| BR-20 | Flujo de venta y visibilidad de anuncios vendidos | P2 | Web móvil | Pendiente de definir |
| BR-21 | Motor con cilindros, desplazamiento y aspiración | P2 | Ficha y edición | Absorbida por BR-26 |
| BR-22 | Transferencia de propiedad | P2 | Cuenta y bitácora | Propuesta |
| BR-23 | Ubicación con radio | P2 | Catálogo y Explorar | Propuesta |
| BR-24 | Acceso por invitación para vendedores | P2 | Lanzamiento controlado | Propuesta |
| BR-25 | Perfil público enriquecido | P2 | Perfil y cuenta | Propuesta |
| BR-26 | Ficha técnica estructurada | P2 | Ficha, edición y catálogo | Propuesta |
| BR-27 | Panel operativo, roles y ajustes del programa | P1 | Release 3 | Propuesta aprobada para implementar |
| BR-28 | Mínimos de revisión y puntaje de ficha | P1 | Edición, catálogo y editorial | Decisión de producto; contrato actualizado, pendiente de implementación |
| BR-29 | Asistente opcional con IA | P2 | Edición | Solo propuesta; no implementar ni activar |

## BR-00. Datos de ejemplo y acceso a la pila aislada

**Para qué:** la auditoría usó un servidor simulado. Para validar sesiones, cargas, imágenes y estados reales, hace falta un entorno de prueba. Diseño no ejecutará seeds, migraciones ni resets.

**Necesitamos:**

- Una pila **separada de producción y staging**, con datos ficticios. Codex la prepararía y entregaría la URL, las llaves locales y las cuentas por un medio privado, **no en Git**. El servidor de la app necesita una llave `service_role`, así que debe servir solo para esa pila desechable. Si se comparte con otras tareas, hay que avisar antes de escribir datos.
- Una cuenta nueva sin username, un vendedor, un comprador y dos cuentas de staff, para probar asignaciones.
- Al menos 26 anuncios publicados, para probar tres páginas, y uno por cada otro estado. `approved` y `archived` solo si todavía se usan.
- Anuncios con 0, 1, 8 y 20 fotos **con permiso de uso**: horizontales, verticales y con poca luz. Cuando las reglas no permitan alguno de esos casos en un anuncio publicado, puede ser un borrador.
- Textos cortos y largos, datos faltantes, defectos con y sin foto, servicios y videos.
- Conversaciones vacías, con varios niveles y con contenido editado, eliminado, oculto y denunciado.
- Confirmación de **quién puede correr las E2E y en qué pila**, porque crean y borran datos.

## BR-01. Contacto con el vendedor

**Para qué:** «Contactar al vendedor» abre un perfil sin medios de contacto.

**Decisión (2026-11-30):** la v1 será un **formulario con reenvío por correo** y el comprador necesitará una cuenta. WhatsApp podría agregarse más adelante, solo con el consentimiento explícito del vendedor. Un número dentro de un enlace de WhatsApp queda a la vista de quien lo recibe.

**Forma propuesta para el formulario:**

```ts
contactSeller({ listingId, message, idempotencyKey })
// -> { ok: true }
// -> { ok: false, code: "unauthenticated" | "unavailable" | "rate_limited" | "invalid" | "unknown", fieldErrors? }

// En los datos públicos del anuncio:
contactAvailable: boolean
```

**Decisión de backend (2026-12-02):** `contactSeller({ listingId, message, idempotencyKey })` con errores tipados `unauthenticated | unavailable | rate_limited | invalid | unknown`, y `contactAvailable` en el detalle.

**Contrato confirmado (2026-12-02):**

```ts
contactSeller({ listingId, message, idempotencyKey })
// -> { ok: true, status: "queued" }
// -> { ok: false, error, message, fieldErrors?, retryAfterSeconds? }
//    fieldErrors solo en invalid; retryAfterSeconds (entero) solo en rate_limited.
```

- Máximo **1,500 caracteres**. Textos: «Escribe tu mensaje antes de enviarlo.» y «Tu mensaje debe tener como máximo 1,500 caracteres.»
- El vendedor ve solo el @username del comprador y el mensaje.
- Regreso después de ingresar: `next=/autos/<id>?contacto=1#contacto`.
- `contactAvailable` ya está en `get_public_listing` (`false` por defecto).

**Diseñado en `/dev/ui#contacto`** con esa forma: tipos y textos en `src/lib/contact.ts` y formulario en `src/components/listing-detail/contact-seller-form.tsx`.

**Para dar por cerrado el contacto falta (integración):** la Server Action real conectada al formulario; mostrar «Escribir al vendedor» solo si `contactAvailable` es `true` (si no, «Ver perfil del vendedor»); abrir el formulario al llegar con `?contacto=1`; y una E2E del envío. **Pendiente de producto:** cómo responde el vendedor, dado que no ve el correo del comprador. El aviso de éxito no promete respuesta por correo.

**Condiciones:** comprobar en el servidor que el anuncio sigue publicado. No exponer el correo del vendedor. Incluir límites, protección contra spam, denuncias y registro mínimo. Exigir una sesión válida. Definir si al vendedor se le comparte el correo del comprador o se usa una dirección intermedia, y avisarlo **antes de enviar**. Definir también cómo se responde y cuánto tiempo se guarda el mensaje. El envío real depende de que se valide el SMTP.

## BR-02. Conservar el destino después del registro

**Para qué:** quien pulsa «Vende tu auto» y crea una cuenta debería llegar al formulario después de confirmar su correo. El enlace simple a `/registro` no depende de esta solicitud.

**Forma propuesta:** que `signUp` reciba `next`, lo valide con `safeInternalPath` y lo conserve en la confirmación y en los redireccionamientos por error.

**Condiciones:** aceptar solo rutas internas y probar enlaces externos, codificados y vencidos. Codex debe revisar también el callback.

## BR-03. Resultado de las acciones de conversación y moderación

**Para qué:** las acciones no devuelven resultado y no revisan el error del RPC. La UI no puede confirmar si funcionaron. Aplica a `comment-actions.ts` y `staff/comentarios/actions.ts`.

**Forma propuesta:**

```ts
type ActionResult =
  | { ok: true; message: string }
  | { ok: false; code: "unauthenticated" | "forbidden" | "not_found" | "invalid" | "rate_limited" | "conflict" | "unknown"; message: string; fieldErrors?: Record<string, string[]> };
```

Las acciones deben funcionar con `useActionState`, es decir, recibir también el estado anterior. Si hay un error, la UI debe poder conservar el texto. Los mensajes no deben exponer errores de la base ni contenido moderado.

## BR-04. Guardado estructurado de la ficha enriquecida

**Para qué:** el formato con `|` falla si el texto incluye ese carácter. Además, un error redirige y hace que se pierda lo escrito.

**Forma propuesta:** una acción que reciba JSON con tipos, lo valide en el servidor y siga usando el RPC atómico:

```ts
saveRichListing(listingId, {
  ownership, documentation,
  equipment: [{ name }],
  modifications: [{ category, name, description }],
  flaws: [{ category, title, description, photoId }],
  serviceRecords: [{ serviceDate, mileageKm, description, documentAvailable }],
  includedItems: [{ name, description }],
  videos: [{ type, url }],
}, { expectedVersion })
// -> { ok: true, version }
// -> { ok: false, code: "invalid" | "not_editable" | "conflict" | "unknown", message, fieldErrors? }
// Ejemplo de clave en fieldErrors: "serviceRecords.2.mileageKm"
```

**Condiciones:**

- Confirmar si las secciones omitidas se conservan o se borran. Hoy se reemplazan todas y la UI debe enviar la ficha completa.
- Definir cómo detectar ediciones simultáneas (`expectedVersion` es solo una opción).
- Comprobar que cada `photoId` pertenezca al anuncio.
- Definir **identificadores estables** para los servicios. Si cada guardado vuelve a crear las filas, los vínculos de BR-09 se romperían.
- Confirmar si el formulario básico admitirá guardado parcial. Mientras tanto, también se enviará completo.

## BR-05. Versiones para comparar en la revisión

**Para qué:** staff necesita saber qué cambió desde que pidió correcciones.

**Forma propuesta:** guardar una copia inmutable en cada envío y ofrecer una consulta solo para staff:

```ts
{
  currentSubmission: { id, submittedAt },
  previousSubmission: { id, submittedAt } | null,
  changes: [{ section, field, itemId?, kind: "added" | "removed" | "changed", before, after }],
}
```

**Condiciones:** incluir datos básicos, ficha enriquecida, portada y orden de fotos. Las fotos se comparan por identificador. Definir la retención de las fotos borradas y proteger el VIN y otros datos privados. Los anuncios anteriores pueden no tener copia; la UI dirá «No hay una versión anterior para comparar». Esto también serviría como referencia para las revisiones de Spots.

## BR-06. Datos completos y portada en el perfil

**Para qué:** las tarjetas del perfil dicen «Km no indicados» porque `get_public_profile_listings` no incluye ese dato. Además, se consultan y firman todas las fotos para mostrar solo la portada.

**Forma propuesta:** devolver el mismo resumen que el catálogo: `title`, `year`, `brandName`, `modelName`, `variant`, `priceMxn`, `mileageKm`, `city`, `stateRegion` y `cover`.

**Condiciones:** incluir solo anuncios publicados y datos públicos, con paginación. `null` debe significar que falta el dato, no que la consulta lo omitió. No devolver rutas de Storage.

## BR-07. Variantes de imagen y caché segura

**Para qué:** una tarjeta de 348 px puede descargar la foto original. Las URLs firmadas cambian, así que el navegador y el optimizador aprovechan mal la caché.

**Necesitamos:** variantes de unos 480, 960, 1600 y 2400 px de ancho, sin ampliar el original, con ancho, alto y, si conviene, un `blurDataURL` pequeño.

```ts
type PublicPhoto = {
  id: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
  sources: Array<{ url: string; width: number }>;
};
```

**Opciones por evaluar:** transformaciones de Supabase, variantes generadas al finalizar la carga o una ruta de imágenes que compruebe el estado del anuncio. Hay que confirmar el plan, los costos y la disponibilidad local de las transformaciones.

**Condiciones de seguridad:**

- Acordar cuánto puede tardar en dejar de verse una foto al pausar o borrar un anuncio. **Ni las URLs firmadas ni la caché del navegador, la CDN o el optimizador se invalidan de inmediato por sí solas.**
- No hacer público el bucket ni exponer rutas privadas. Las fotos privadas no deben usar una caché pública compartida.
- Permitir solo el origen y las rutas necesarias, sin comodines amplios.
- Revisar que las variantes no incluyan metadatos EXIF, en especial la ubicación.

Hasta acordarlo, la UI mantendrá `unoptimized` y `<img>`.

**Variantes confirmadas (2026-12-02),** generadas con Sharp, con URL firmada y dimensiones reales:

| Variante | Tamaño máximo | Uso en el diseño | `sizes` previsto |
|---|---|---|---|
| `card` | 880 × 660 (4:3) | Catálogo, home y perfil | `(min-width: 1024px) 440px, (min-width: 640px) 50vw, 100vw` |
| `cover` | 1720 × 1290 (4:3); vertical completa dentro de 1720 × 1720 | Portada del detalle | `(min-width: 1280px) 860px, (min-width: 1024px) 66vw, 100vw` |
| `gallery` | Hasta 2400 px, sin recorte | Visor a pantalla completa | `100vw` |
| `thumb` | 560 × 420 (4:3) | Mosaico, foto del defecto y tira del visor | `(min-width: 640px) 280px, 50vw` |

**Para dar por cerrado el rendimiento del detalle falta (integración):** pasar de `<img>` simple a `srcset`/`sizes` con esas variantes en portada, mosaico, defectos y visor; quitar `unoptimized` donde aplique; y medir LCP y CLS con fotos reales en un celular de gama media. Cada variante debe seguir llegando con su ancho y alto.

## BR-08. Catálogo filtrado y paginado

**Para qué:** hoy se cargan hasta 240 anuncios, se firman todas sus fotos y se filtra en memoria. Los demás anuncios no aparecen en el catálogo.

**Forma propuesta:**

```ts
getPublicCatalog({ q, brand, model, order, page, pageSize })
// -> {
//      items: PublicListingSummary[],  // solo la portada
//      total: number,
//      facets: { brands: [{ name, count }], models: [{ name, brandName, count }] },
//    }
```

**Condiciones:**

- Mantener los parámetros actuales de la URL: `q`, `marca`, `modelo`, `orden` y `pagina`.
- Usar un orden estable cuando haya empates y límites de página en el servidor.
- Definir si las opciones de marca y modelo consideran los demás filtros.
- Firmar o preparar solo las portadas visibles, según BR-07.
- Home necesita una consulta limitada de destacados y recientes, sin cargar todo el catálogo.
- **Opcional, sujeto a aprobación:** filtros de precio, año, kilometraje, estado, transmisión y carrocería.
- **Opcional:** `declaredFlawCount: number | null`. `null` significa que no hay información; `0` solo se usaría si el propietario declaró explícitamente que no conoce defectos. No basta con contar filas.

## BR-09. Documentos y comprobantes privados

> **En pausa (2026-11-30).** No forma parte del lanzamiento. No implementar hasta tener una definición legal.

**Para qué:** existe un bucket, pero falta el flujo para usarlo de forma segura. La propuesta de interfaz está en la [sección 8 de la auditoría](00-auditoria.md#8-documentos-y-comprobantes-privados-sin-ui).

**Decisiones previas de producto y legal:** finalidad, documentos permitidos, aviso y consentimiento, acceso de staff, retención, eliminación, solicitudes de los titulares y significado de «revisado».

**Datos propuestos:**

```ts
type OwnerDocument = {
  id: string;
  listingId: string;
  kind: "invoice" | "import" | "service_receipt" | "other";
  displayName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  serviceRecordIds: string[];
  processingStatus: "uploading" | "validating" | "quarantined" | "ready" | "rejected" | "deleting" | "delete_failed";
  reviewStatus: "pending" | "matches_declaration" | "needs_clarification" | "illegible" | "not_applicable";
  ownerMessage: string | null;
  permissions: { canOpen: boolean; canReplace: boolean; canEditLinks: boolean; canDelete: boolean };
};
// El tipo para staff agrega notas internas e historial. Nunca se devuelven al propietario.
```

**Operaciones:**

| Operación | Quién | Condición principal |
|---|---|---|
| Listar | Propietario y staff | Cada rol recibe solo sus campos, sin rutas ni URLs |
| Reservar, subir, finalizar o cancelar | Propietario | Solo en estados editables, con cuota y operaciones repetibles sin duplicados |
| Vincular con servicios | Propietario | El archivo y el servicio pertenecen al mismo anuncio |
| Reemplazar | Propietario | Crea una versión nueva y reinicia la revisión |
| Eliminar o reintentar | Propietario | Sigue la política de retención y limpia Storage |
| Abrir | Propietario y staff autorizado | Comprueba permisos y estado, registra el acceso y entrega una URL corta |
| Revisar | Staff asignado o admin | Exige motivo si no coincide, controla ediciones simultáneas y registra la acción |

**Condiciones:**

- Validar el contenido real del archivo, además del MIME declarado. Definir el análisis de malware y la cuarentena. Solo se pueden abrir archivos en estado `ready`.
- Revisar la política de carga directa actual, para que nadie omita la reserva y la validación. También hay que revisar los archivos que ya estén en el bucket.
- Definir tipo de entrega, encabezados y aislamiento para abrir PDF de forma segura.
- Aclarar si se permiten varios comprobantes por servicio y varios servicios por comprobante. Proponemos que sí.
- Los identificadores de servicio deben ser estables (BR-04).
- Los errores no deben revelar si existe un documento ajeno.
- Probar el acceso de otro usuario, staff sin asignación, sesiones vencidas, cambios simultáneos, archivos falsificados, limpieza y reemplazos.
- `document_available` seguirá siendo una declaración. Un indicador público de revisión sería **otro dato**, sujeto a aprobación, y nunca incluiría el archivo, el nombre, la ruta ni la URL.

## BR-10. Contrato de Spots para la UI

**Para qué:** diseñar las pantallas a partir de datos estables y no de tablas internas. Diseño hará la UI y Codex, el backend.

**Solicitamos antes de empezar la UI:** tipos, lecturas, acciones, errores y datos de ejemplo. Los nombres son una propuesta.

| Pantalla | Datos y acciones |
|---|---|
| `/comunidad` | Spots recientes aprobados. Definir si las novedades editoriales salen de código, base de datos o CMS |
| `/spots` | Lista paginada con portada, título, categoría y ciudad; filtros por búsqueda, ciudad y categoría; total; favorito de la sesión |
| `/spots/[slug]` | Información publicada, fotos aprobadas, dirección pública, horario, enlace, normas, username, total de favoritos y favorito de la sesión; guardar y denunciar |
| `/cuenta/spots` | Spots propios, estado, mensaje de staff y, por separado, la versión publicada y la propuesta pendiente. Definir dónde se consultan los favoritos guardados |
| `/cuenta/spots/nuevo` y `/[id]/editar` | Crear, guardar, enviar y administrar fotos; permisos, requisitos pendientes y errores por campo |
| `/staff/spots` y `/[id]` | Cola, filtros, asignación, denuncias, historial, comparación y acciones permitidas |

**Condiciones compartidas:**

- Las acciones usan el formato de resultado de BR-03 y las fotos públicas, el de BR-07.
- Las lecturas públicas solo incluyen versiones aprobadas. No exponen identificadores de autores ni propuestas privadas.
- Una edición pendiente **no reemplaza** la versión publicada hasta aprobarse.
- Definir el catálogo de categorías, la política de slugs y qué ve el público si un spot se oculta o archiva.
- `permissions` indica las acciones posibles, pero el servidor vuelve a comprobarlas.
- La dirección debe corresponder a un lugar público. El mapa no forma parte del MVP. Aun sin mapa, hay que decidir si las coordenadas se publican.
- Dar datos de ejemplo de cada estado, incluidos sin fotos, propuesta pendiente sobre un spot publicado, oculto y denunciado.

### Comparación con `PHASE_7_API.md` (`a211982`)

Se revisó el contrato y los tipos con commit, además de las políticas de lectura de la primera migración. No se probó el backend.

**Ya está cubierto:** lista y detalle públicos, categorías, borradores, envío y revisión. También favoritos, denuncias, auditoría para staff, cola de revisión y errores con códigos. La versión publicada se conserva mientras se revisa otra. Las fotos se validan y se guardan sin EXIF ni GPS, con texto alternativo.

| ID | Prioridad | Qué falta | Efecto en la UI | Propuesta |
|---|---|---|---|---|
| **BR-10.1** | P0 | El autor no puede leer el motivo de «cambios solicitados», «rechazado» u «oculto». `PrivateSpot` no lo incluye y `spot_audit` es solo para staff | El autor no sabe qué corregir | Agregar un mensaje para el autor a sus revisiones y ocultamientos. Debe ser **distinto de la nota interna**; no abrir la auditoría ni publicar notas anteriores |
| **BR-10.2** | P0 | Una revisión nueva empieza sin fotos | Corregir un texto obliga a subir todas otra vez. Si no se suben, al aprobarla el spot podría quedarse sin fotos | Copiar los vínculos de las fotos publicadas a la revisión nueva, sin duplicar archivos, y proteger en la limpieza los que sigan en uso |
| **BR-10.3** | P1 | `media` no incluye `width` ni `height` | No se puede reservar el espacio real en la galería. Las tarjetas sí pueden usar una proporción fija | Agregar ambos a las fotos públicas y privadas |
| **BR-10.4** | P1 | Las URLs públicas vencen a los 120 s | Las fotos con carga diferida pueden fallar si alguien tarda en bajar. La caché también se aprovecha mal | Resolver junto con BR-07, sin ampliar el plazo antes de definir la revocación |
| **BR-10.5** | P1 | Las listas no incluyen total ni indican si hay más resultados. No hay opciones de ciudad | No se puede mostrar «24 de 60» ni un filtro de ciudades confiable. `city` exige una coincidencia exacta | Devolver `{ items, total, nextOffset }` y las ciudades con spots visibles, con su región. Para saber si hay más resultados, mientras tanto se puede pedir un elemento extra, hasta 49 por página |
| **BR-10.6** | P1 | No hay consulta de spots favoritos | Se pueden guardar, pero no hay dónde verlos | Agregar una consulta paginada de favoritos visibles, o dejar la lista fuera del MVP |
| **BR-10.7** | P1 | Los errores no indican el campo. `SPOT_CONFLICT` puede significar slug usado, foto repetida o denuncia duplicada | No siempre se puede marcar el campo correcto | Agregar `fieldErrors` y códigos distintos para cada conflicto |
| **BR-10.8** | P1 | No se puede cambiar el orden ni el texto alternativo de una foto. La portada tampoco está definida | Para corregirlos, hay que quitar la foto y volver a subirla | Agregar una operación atómica y confirmar que la portada es la de menor `sortOrder` |
| **BR-10.9** | P1 | El límite es de 4 MiB y no se admite HEIC | Muchas fotos de celular pueden superar el límite. Además, es distinto al de los anuncios (10 MiB) | Evaluar una carga directa a una zona de cuarentena con validación posterior. Como alternativa, probar la reducción en el navegador; el servidor debe seguir validando |
| **BR-10.10** | P1 | No hay datos de ejemplo. Tampoco se pueden descartar borradores ni archivar o retirar un spot propio | No se pueden revisar todos los estados y el autor no puede retirar su contenido | Agregar los datos a BR-00. Definir el retiro y la eliminación, incluida la retención |

**Decisiones de producto:**

- **Horario, enlace y normas:** aparecían en la propuesta de la Fase 7, pero no en el contrato. ¿Entran en el MVP? Mientras no existan, la UI no los mostrará.
- **Novedades de `/comunidad`:** no tienen una fuente. Recomendación: empezar solo con spots recientes.
- **Ubicación:** el contrato publica la dirección y las coordenadas. Se recomienda que staff confirme que el lugar es público antes de aprobarlo. La UI no mostrará un mapa en el MVP.
- **Slug:** hoy lo elige el autor y el contrato no permite cambiarlo. Recomendación: generarlo a partir del título y resolver los duplicados en el servidor.

**Otras notas para la UI:**

- El contrato no incluye `permissions`. La UI puede mostrar acciones según el rol, el estado y `reviewer_id`, pero el servidor siempre decide.
- Ninguna respuesta debe llegar a un componente cliente con más datos de los que necesita. Esto incluye `storage_path`, `actor_id` y los datos privados de las revisiones.
- `next.config.ts` aumenta a 5 MB el límite de **todas** las Server Actions, no solo el de Spots. Codex debe confirmar que es intencional. Para fotos de hasta 4 MiB, conviene verificar también el límite de solicitudes del proveedor de hosting; un error ahí ocurriría antes de llegar a la acción.

**Antes de la Fase 7:** resolver BR-10.1 y BR-10.2. Los demás puntos se pueden acordar por pantalla.

## BR-11. Imagen para compartir cada anuncio

**Para qué:** muchas visitas llegarán desde redes. Las URLs firmadas vencen y no sirven como imágenes OG estables. El título, el precio y la descripción usarían las lecturas públicas actuales.

**Necesitamos:** una ruta pública estable que entregue una imagen de 1200 × 630 **solo si el anuncio está publicado**, por ejemplo `/og/autos/{id}`. Diseño puede hacer la composición si el backend ofrece una lectura segura de la portada.

**Condiciones:** usar una imagen genérica si no hay portada; seguir la política de caché y metadatos de BR-07; definir el comportamiento al pausar un anuncio. **Las redes pueden conservar una copia aunque DRVN retire la imagen.** Esto debe reflejarse en la política de privacidad y en las expectativas del vendedor. Las URLs legibles son una decisión aparte; `/autos/{uuid}` debe seguir funcionando o redirigir.

## BR-12. Encuadre, categoría y pie de foto

> **Actualización (2026-11-30):** las tarjetas normales y el detalle horizontal usan 4:3, que conserva cerca del **89 % del ancho** de una foto de 3:2. Los espacios editoriales usan 4:5, que conserva cerca del **53 %**, y la portada de home usa 21:9. En una foto vertical de 2:3, el recorte a 21:9 conserva cerca del 29 % del alto. Por eso, **`focalX` y `focalY` pasan a P1**. Ayudan a elegir qué se ve, pero no evitan que se pierda parte de la foto. La categoría, el pie de foto y el texto alternativo siguen en P2.

**Para qué:** elegir qué parte de la foto se conserva al recortarla, agrupar la galería y escribir mejores textos alternativos.

```ts
{
  focalX: number | null;        // de 0 a 1
  focalY: number | null;        // de 0 a 1
  category: "exterior" | "interior" | "engine" | "underbody" | "detail" | "other" | null;
  caption: string | null;
  altText: string | null;
}
```

**Condiciones:** los campos serían opcionales y editables solo cuando el anuncio lo permita. Limitar la longitud, moderar los textos y mantenerlos separados: un pie de foto no reemplaza al texto alternativo. Los documentos **nunca** se guardan como fotos del anuncio. Codex puede cambiar los nombres de las categorías. Sin el encuadre, la UI recorta desde el centro. La galería siempre muestra la foto completa.

## BR-13. Número público de anuncio

> **Descartada por ahora (2026-11-30).** Se quitó del diseño. No implementar.

**Para qué:** las maquetas muestran «Nº 047», pero los anuncios solo tienen UUID.

**Forma propuesta:** `listingNumber: number | null`, único y permanente. Se asigna la primera vez que se publica el anuncio y no se reutiliza. Debe estar en el catálogo, el perfil, el detalle y staff.

**Condiciones:** la asignación debe ser segura si se publican varios anuncios al mismo tiempo. Definir si se asignan números a los anuncios ya publicados. Un número consecutivo permite estimar cuántos anuncios se han publicado, así que producto debe aceptarlo. **La UI no inventará un número** a partir de la posición ni del UUID.

## BR-14. Cita del propietario

> **Aprobada (2026-11-30).** Lista para definir el contrato. La revisión de staff y el consentimiento para usarla en home siguen siendo necesarios.

**Para qué:** las maquetas destacan una cita, pero no existe un campo para ella. Extraerla automáticamente de la historia podría cambiar su sentido.

**Forma propuesta:** `ownerQuote: string | null`, de hasta unos 140 caracteres, escrita por el propietario y revisada por staff.

**Condiciones:** incluirla en el guardado de BR-04 y en la comparación de BR-05. Si se usa en home, también se necesita una selección editorial y el consentimiento del autor. Mientras no exista, la UI no mostrará una cita.

## BR-15. Fecha y color en los datos públicos

**Para qué:** las maquetas muestran «Hace 3 días» en el detalle, y el año con el color o la versión en el inventario.

**Forma propuesta:** agregar `published_at` a `get_public_listing`, y `exteriorColor` al catálogo (BR-08) y al perfil (BR-06). El color ya existe en la base y en el detalle público. El catálogo ya incluye la fecha de publicación.

**Condiciones:** confirmar si la fecha se conserva al pausar y reanudar un anuncio. Si un dato no está disponible, la UI lo omite.

## Backend de la web móvil

Orden aprobado: BR-16 → BR-08 y BR-17 juntos → BR-18. La base de estas solicitudes es `1053aed`. Cada entrega tendrá su propia rama, contrato TypeScript y pruebas SQL y E2E. La entrega conjunta de catálogo y conteos va en una rama de BR-08 y BR-17. Staging requiere aprobación explícita, respaldo y dry-run antes de aplicar migraciones. Avisar antes de resetear la base compartida.

## BR-16. Guardados de anuncios

- Tabla con clave única por usuario y anuncio. La RLS permite leer y modificar las filas propias. El usuario se obtiene de la sesión.
- `setSaved(listingId, saved: boolean)` es idempotente y devuelve el estado resultante. Si falta sesión devuelve el error tipado `AUTH_REQUIRED`, que abre el sheet de login.
- `getSavedState(listingIds: string[]): Promise<Record<string, boolean>>` devuelve el estado de las tarjetas en páginas cacheadas mediante una consulta privada sin caché. Una sesión anónima sólo recibe estados falsos.
- Errores tipados de `setSaved`: `AUTH_REQUIRED | NOT_FOUND | RATE_LIMITED | UNKNOWN`. El límite puede ser por usuario.
- `listSaved` pagina por cursor estable de fecha de guardado e ID. Devuelve los anuncios visibles y `hiddenCount`, el total de guardados no disponibles, independiente de la página. Los pausados o vendidos se ocultan y conservan la fila.
- Catálogo y detalle agregan `isSaved` al resultado de sesión. Consultar por lote en catálogo. Los datos de sesión se fusionan después de leer la caché pública o se sirven en una respuesta privada `no-store`. La proyección cacheada pública omite el campo.
- Pruebas SQL de privacidad entre usuarios y acceso anónimo. E2E de "guardar" repetido, quitar, paginar, ocultar por estado y verificar que un visitante anónimo jamás reciba `isSaved: true`, incluso después de una visita autenticada al mismo anuncio.

## BR-17. Conteos facetados y total en vivo

- BR-08 lleva el filtrado y la paginación del catálogo a PostgreSQL. La consulta del catálogo y «Ver N autos» comparten filtros normalizados y reglas de visibilidad. Conservar los parámetros y el orden del catálogo.
- `getExploreCounts(filters)` recibe los filtros activos y devuelve `{ style, budget, era, brand }`. Cada faceta contiene elementos `{ key, label, count }`; las etiquetas de los rangos salen del módulo compartido.
- Cada conteo facetado aplica todos los filtros activos excepto el de su propia faceta. Las facetas son estilo, presupuesto, época y marca. Cachear por filtros normalizados y sin datos de sesión. Usar TTL corto e invalidar al cambiar la disponibilidad pública, los datos de comparación o la taxonomía.
- Presupuesto MXN: menos de 250,000; [250,000, 500,000); [500,000, 1,000,000); [1,000,000, 2,000,000); [2,000,000, sin máximo). El importe exacto de 2,000,000 cae en el último rango por la regla de límite inferior inclusivo y superior exclusivo.
- Época por año modelo: hasta 1979; 1980–1989; 1990–1999; 2000–2009; 2010 en adelante.
- Usar las marcas del catálogo y `BODY_STYLES`, el enum de validación existente en la app: Coupé, Sedán, Convertible, Hatchback, SUV, Pickup, Vagoneta y Otro. PostgreSQL guarda `body_style` como texto. Revisar los valores históricos antes de implementar y consultar a Diseño si alguno necesita mapeo.
- Sin filtro sobre un campo, un anuncio que carezca de él cuenta en el total y en las demás facetas. No suma a ningún rango de ese campo y no se crea «Sin dato». Con un filtro activo sobre ese campo, queda excluido.
- Definir los rangos una sola vez en un módulo compartido por catálogo, conteos y frontend. Probar paridad en los límites exactos de precio y año, datos faltantes y combinaciones de facetas.

## BR-18. Sugerencias de marcas y modelos

- Reutilizar la visibilidad pública de BR-17. Buscar por prefijo normalizando acentos y mayúsculas y devolver hasta ocho resultados, primero marcas y luego modelos con su marca. Cada resultado incluye identificador estable y etiqueta.
- La respuesta es pública y cacheable. Probar acentos, orden y límite, modelos homónimos de distintas marcas y que una sugerencia desaparezca al retirar su último anuncio visible.

## BR-19. Auto de la semana y Destacados

Decisión de producto del 2026-12-05: BR-28 sustituye el requisito de textos completos y el puntaje anterior por el puntaje común de ficha. Este documento define el cambio pendiente de implementación; no indica que la selección desplegada se haya recalculado.

- Requisitos para las tres listas: anuncio publicado y visible, al menos seis fotos válidas (alineado con BR-28), portada normalizada de al menos 1600 px de ancho sin ampliación y `score >= editorialMinScore`, configurable con valor inicial **85**. No exigir adicionalmente servicio, historia de propiedad o documentación como bloqueos independientes. Una fijación manual también cumple estos requisitos.
- Usar el mismo puntaje calculado en servidor por BR-28; no mantener una segunda fórmula editorial ni sumar recencia al score. Desempatar por publicación descendente, nulos al final, y UUID ascendente. La antigüedad no reduce la completitud.
- Al desplegar el cambio, recalcular los candidatos y las tres listas con la nueva versión de pesos y umbral. Invalidar el resultado semanal almacenado y la caché; conservar el historial real de apariciones y los intervalos manuales. Elegir nuevamente entre candidatos elegibles, permitiendo conservar el auto de la semana actual si sigue calificando; no excluirlo por su propia aparición en la semana actual. Aplicar la exclusión de ocho semanas anteriores y deduplicar las tres listas. Si pierde elegibilidad, reemplazarlo o devolver `null`; nunca relajar el umbral. Repetir esta evaluación al cambiar pesos, umbral, visibilidad o datos que afecten el score. Serializar recálculo y lectura por semana/revisión para no mezclar versiones ni duplicar historial. Staging conserva el requisito de OK explícito, respaldo y dry-run.
- Auto de la semana: una selección estable desde el lunes a las 00:00 de `America/Mexico_City`, con historial de los autos que sí se mostraron. Se excluyen todas las selecciones de las ocho semanas anteriores, incluidas las manuales y los reemplazos. Si el seleccionado sale de publicación, se elige otro elegible. Si se agota el conjunto, se devuelve `null`.
- Premium: hasta cuatro. Primero entran los fijados vigentes, en su orden. Se ignoran los que pierdan elegibilidad o coincidan con el Auto de la semana. Los lugares libres se completan por puntaje. Normales: hasta seis por puntaje, excluyendo al Auto de la semana y a todos los Premium. Si faltan candidatos, todas las listas devuelven menos elementos y preservan los requisitos y la deduplicación. Con cinco anuncios elegibles puede haber un Auto de la semana y cuatro Premium.
- Fijaciones: superadmin programa un Auto de la semana y un orden de hasta cuatro Premium, cada programación con intervalo `[startsAt, endsAt)`. El Auto de la semana admite cita opcional de hasta 180 caracteres. Se guarda actor y fecha por alta, cambio y cancelación. Los intervalos por sección no se solapan. La caducidad devuelve los lugares a la selección automática. Una fijación vigente de la semana también debe respetar las ocho semanas. Si ya no califica al llegar la fecha, entra el automático.
- Migraciones propuestas: función SQL y pesos privados. Después, tablas de selección, exclusión histórica, ventanas manuales y auditoría. Por último, RPC pública de lectura y RPC privadas con comprobación explícita de permiso editorial para superadmins designados. El rol `staff` y los `admin` sin ese permiso conservan su alcance. Las banderas actuales se mantienen durante la transición de la home.
- Las tres proyecciones comparten un cálculo de selección. Escriben el historial semanal una sola vez en una transacción y usan bloqueo por semana. La zona IANA define el periodo. La caché vence en el siguiente cambio de semana o de vigencia, con invalidación al despublicar o cambiar fijaciones. Probar solapamientos, despublicación, escasez, expiración, dos solicitudes concurrentes, permisos y las ocho semanas.

```ts
type EditorialPeriod = { startsAt: string; endsAt: string };
type EditorialPick = {
  listing: PublicListingSummary;
  source: "manual" | "automatic";
};
type WeeklyPick = EditorialPick & EditorialPeriod & { quote: string | null };

declare function getWeeklyPick(): Promise<WeeklyPick | null>;
declare function getPremiumPicks(): Promise<EditorialPick[]>; // hasta 4, por orden
declare function getFeatured(): Promise<EditorialPick[]>; // hasta 6, por orden

type EditorialAdminCommand =
  | { type: "scheduleWeekly"; listingId: string; period: EditorialPeriod; quote: string | null }
  | { type: "schedulePremium"; listingIds: string[]; period: EditorialPeriod }
  | { type: "cancel"; scheduleId: string };

type EditorialSchedule = (Exclude<EditorialAdminCommand, { type: "cancel" }>) & {
  id: string;
  changedAt: string;
  actorId: string;
};
type EditorialAdminState = {
  revision: number;
  weekly: WeeklyPick | null;
  premium: EditorialPick[];
  schedules: EditorialSchedule[];
};
type EditorialError =
  | "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "NOT_ELIGIBLE" | "NOT_FOUND"
  | "SCHEDULE_OVERLAP" | "CONFLICT" | "UNKNOWN";
type EditorialResult<T> = { ok: true; data: T } | { ok: false; code: EditorialError };
declare function getEditorialAdminState(): Promise<EditorialResult<EditorialAdminState>>;
declare function updateEditorial(
  command: EditorialAdminCommand, expectedRevision: number,
): Promise<EditorialResult<EditorialAdminState>>;
```

La home puede leer las tres listas en la misma solicitud y compartir un resultado para evitar mezclas mientras cambia una vigencia. El catálogo y el detalle mantienen su contrato. El panel recibe actor y fecha por separado de las proyecciones públicas.


## BR-20. Flujo de venta

Al marcar un auto como vendido, usar un estado `sold` o una transición que lo saque de `published`. El anuncio desaparece del catálogo y de Guardados. Se conserva la fila del guardado para que cuente como no disponible. Diseño puede mostrar «Vendido» en el detalle si se aprueba una proyección pública específica para ese estado. BR-22 completa este flujo con una oferta de transferencia opcional y la bitácora del vehículo.

## BR-21. Motor con cilindros, desplazamiento y aspiración

El alcance vigente se presenta en BR-26, que absorbe esta propuesta.

- Proponer tres campos opcionales de la ficha: número entero de cilindros, desplazamiento entero en cm³ y aspiración normalizada (natural, turbo, supercargada, turbo y supercargador, u otra). Dejar `null` cuando no aplique o el propietario no lo haya declarado. Mantener `engine` como texto libre para detalles y vehículos rotativos, eléctricos o con configuraciones que no encajen en esos campos.
- Contrato propuesto para edición, detalle público y revisión staff: `engineCylinders: number | null`, `engineDisplacementCc: number | null`, `engineAspiration: "naturally_aspirated" | "turbocharged" | "supercharged" | "twincharged" | "other" | null`. La UI puede mostrar litros a partir de cm³. Conserva la ficha pública existente y añade campos opcionales; el catálogo no necesita este cambio hasta que haya un filtro aprobado.
- Migración de datos propuesta: añadir columnas nulas y hacer primero un inventario de `engine`. Preparar un backfill idempotente que sólo llene campos vacíos a partir de valores explícitos y unívocos, por ejemplo `V6`, `1,598 cm³` o `turbo`. No inferir especificaciones a partir de marca, modelo o año. Dejar textos ambiguos para revisión y conservar `engine` intacto. Medir filas reconocidas, ambiguas y sin dato antes de aplicar.
- Probar unidades, límites, valores nulos, vehículos sin cilindros, textos ambiguos y ausencia de sobrescritura al repetir el backfill. Cualquier ejecución remota requiere aprobación, respaldo y dry-run.

## BR-22. Transferencia de propiedad

Propuesta para completar BR-20. La cuenta vendedora puede marcar un anuncio como `sold`, con una oferta de transferencia opcional a un usuario identificado por username. Al marcarlo vendido deja catálogo y Guardados. Sólo el comprador indicado puede aceptar. La oferta admite cancelación del vendedor, rechazo del comprador y caducidad. Si no se acepta, el anuncio sigue vendido y no nace un periodo de propiedad.

Proponer un registro estable de vehículo, periodos consecutivos de propiedad y ofertas privadas con un único pendiente por vehículo. Al aceptar, una transacción bloquea la oferta y el vehículo, cierra el periodo anterior, abre el del comprador una sola vez y crea su borrador vinculado. El anuncio anterior conserva su dueño original. Para republicar, el comprador pasa por la revisión normal. La migración agrega `sold`, un enlace vehículo–anuncio inicialmente nullable y las nuevas tablas. El backfill crea un vehículo por anuncio legado cuando haga falta y conserva la información de adquisición declarada sin inferir identidad ni ventas previas.

Servicio y fotos se conservan vinculados al vehículo y a su registro original. La bitácora pública proyecta fechas y eventos permitidos sin UUID, contactos, VIN ni documentos privados. La publicación de fotos históricas se rige por visibilidad y licencia. Separar el acceso a historial privado de los permisos para editar el nuevo borrador. Probar doble aceptación, compradores ajenos, caducidad, republicación y ausencia de filtraciones.

Contrato propuesto con acciones tipadas `markSold(listingId, buyerUsername?)`, `acceptOwnershipTransfer(transferId)`, `cancelOwnershipTransfer(transferId)` y `declineOwnershipTransfer(transferId)`. `acceptOwnershipTransfer` devuelve el ID del borrador. Errores `AUTH_REQUIRED`, `NOT_FOUND`, `NOT_OWNER`, `NOT_BUYER`, `EXPIRED` y `CONFLICT`. Proyección de bitácora con `type`, `occurredAt` y datos públicos del evento. Queda por decidir si el detalle histórico muestra «Vendido» o deja de resolver públicamente.

## BR-23. Búsqueda por municipio y radio

Usar las claves de área municipal y estatal del INEGI como identidad estable. Importar una edición fechada del Marco Geoestadístico, calcular centroides de los polígonos municipales y guardar la geometría de búsqueda en un esquema privado. El buscador normaliza acentos, mayúsculas y espacios, incluye estado y reconoce alcaldías. Las coordenadas representan únicamente el centroide municipal. [Marco Geoestadístico del INEGI](https://www.inegi.org.mx/programas/mg/default.html) · [Catálogo Único de Claves](https://www.inegi.org.mx/servicios/catalogounico.html)

Recomiendo **PostGIS** con `geography(Point, 4326)`, índice GiST, `ST_DWithin` en metros y `ST_Distance` para la respuesta. Permite indexar distancias geodésicas y trabajar con los polígonos de origen usando la misma extensión. `earthdistance` serviría para radios aproximados sobre una esfera, pero requeriría importar y convertir las geometrías por separado. Crear la extensión en `extensions`. [PostGIS en Supabase](https://supabase.com/docs/guides/database/extensions/postgis)

Añadir `municipality_id` nullable a anuncios y migrar el texto de ciudad/estado con claves, aliases confirmados y coincidencia inequívoca que respete el estado. Un valor ambiguo queda pendiente de selección por el propietario, sin asignación automática. Conservar el texto para compatibilidad. Los anuncios sin municipio aparecen en «Todo México» y se excluyen de radios finitos. El predicado común de BR-17 lo aplica una vez a catálogo, total y todas las facetas. Incluir pruebas de límites exactos, acentos, municipios homónimos y filas sin ubicación.

```ts
type RadiusKm = 10 | 25 | 50 | 100 | 250 | 500;
type LocationFilter =
  | { municipalityId: string; radiusKm: RadiusKm }
  | { lat: number; lng: number; radiusKm: RadiusKm };
// Todo México se representa con location ausente.
type MunicipalitySuggestion = { id: string; name: string; state: string };
declare function searchMunicipalities(query: string): Promise<MunicipalitySuggestion[]>;
// Los resultados del catálogo añaden distanceKm: number | null.
```

La distancia de la respuesta se redondea a kilómetros enteros después de aplicar el radio exacto. La respuesta nunca incluye coordenadas. La ubicación precisa del visitante entra únicamente por solicitud privada sin guardar, sin telemetría de parámetros y sin caché compartida. Las búsquedas por municipio pueden usar la clave de la ubicación en caché.

## BR-24. Invitaciones para vendedores

Propuesta de lanzamiento controlado. Una cuenta confirmada solicita acceso con marca, modelo, año, municipio o ciudad, foto privada y texto breve. Staff puede aprobar o rechazar con motivo y auditoría. Al aprobar se concede capacidad de vender y crear borradores. La cola de moderación de anuncios sigue revisando cada publicación como hoy. La foto usa validación binaria y normalización, y solo es visible para el solicitante y staff.

Cada nuevo vendedor aprobado recibe tres códigos por defecto, configurable. El código puede redimirlo una cuenta confirmada, una sola vez y antes de la caducidad. Guardar un hash del código, emisor, fecha de vencimiento y canje. La propuesta es que el canje habilite a vender y no genere más códigos automáticamente, para mantener controlado el crecimiento. Los códigos que se otorguen a una cuenta se generan con aleatoriedad suficiente, con límites por cuenta y por IP en el perímetro.

El cupo semanal configurable cuenta primeras aprobaciones de anuncios a nivel sitio, en la zona de Ciudad de México. Reservar y consumir cupo en la misma transacción que publica. Un anuncio pausado o enviado otra vez a revisión conserva su primera aprobación. El máximo por defecto es de tres anuncios simultáneos por cuenta en revisión o publicados, incluidos los pausados. Los borradores tienen un límite de frecuencia separado. Aplicar límites configurables al registro, las solicitudes y los mensajes e impedir solicitudes pendientes duplicadas.

Los primeros 50 vendedores distintos aprobados por staff reciben `isFoundingSeller` en su perfil público. Registrar el orden bajo bloqueo para evitar exceder 50 por concurrencia. La migración propone tablas de solicitudes, acceso, configuración, invitaciones y auditoría. Las cuentas vendedoras ya activas requieren una regla de transición explícita para que conservemos el acceso existente sin otorgar insignias retroactivas sin decisión. Probar RLS de medios privados, rechazo, códigos agotados o expirados, cupos concurrentes y compatibilidad con la cola.

Contratos propuestos `applyToSell(input)`, `getMySellerAccess()`, `reviewSellerApplication(id, decision, reason)`, `getMySellerInvites()` y `redeemSellerInvite(code)`. Los errores tipados exponen estado pendiente, cupo agotado, límite de activos, invitación inválida o caducada y límites de frecuencia. El panel staff ve su cola y auditoría. El perfil público recibe únicamente la bandera de fundador.

## BR-25. Perfil público enriquecido

Propuesta P2, pendiente de aprobación. Amplía los datos públicos de `/u/[username]` y la edición del perfil propio. BR-06 sigue cubriendo la proyección paginada de las tarjetas de anuncios del perfil.

### Datos, imágenes y permisos

- Agregar campos opcionales para bio en texto plano de hasta 280 caracteres Unicode, municipio o alcaldía del catálogo de BR-23 e Instagram. La ciudad pública devuelve clave, nombre y entidad del municipio. Los perfiles existentes pueden dejar los campos vacíos.
- Para Instagram, aceptar el nombre de usuario con o sin `@`, normalizarlo a minúsculas y validar de 1 a 30 caracteres ASCII entre letras, números, guion bajo y punto. Rechazar puntos consecutivos, iniciales o finales, así como URLs y texto adicional. La interfaz puede construir el enlace con el dominio fijo de Instagram. El titular controla este campo.
- Reutilizar el pipeline de Sharp de BR-07 para validar por contenido, rechazar formatos y dimensiones fuera de los límites, corregir orientación, recortar y reencodificar sin EXIF ni GPS. Avatar cuadrado en **96 × 96**, **192 × 192** y **400 × 400**. Portada **3:1** en **1200 × 400** y **2400 × 800**. Proponer WebP y exigir que el área de recorte alcance la variante mayor sin ampliar, con `IMAGE_TOO_SMALL` para imágenes insuficientes. Guardar sólo las variantes finales y devolver sus dimensiones reales.
- Usar un bucket privado y RLS. Sólo el titular puede iniciar la escritura, el reemplazo o la eliminación de sus imágenes. El servidor valida y finaliza los objetos en el prefijo autorizado para la cuenta. Ningún cliente puede escribir directamente las variantes finales. Conservar la imagen anterior hasta que la nueva quede procesada y asociada. Si el reemplazo falla o llega una edición concurrente, mantener la versión vigente y limpiar variantes sin referencia después de un periodo de gracia.
- Staff puede ocultar o restaurar avatar, portada o bio. Ocultar requiere motivo y genera un evento de auditoría con campo, actor y fecha. El estado de ocultación pertenece al campo del perfil y se conserva si el usuario edita o reemplaza su contenido. En público, un campo ausente u oculto devuelve `null`. La interfaz muestra iniciales para el avatar, portada predeterminada y módulo de bio omitido, según corresponda.
- Firmar sólo variantes visibles desde el servidor. Proponer firmas de cinco minutos, invalidación de la proyección al ocultar o sustituir un campo y caché del perfil con vigencia acotada por la firma. Una URL emitida previamente puede seguir funcionando hasta que expire. Mantener privadas las rutas de Storage, el material oculto y la auditoría.

### Contrato TypeScript propuesto

```ts
type ProfileImageKind = "avatar" | "cover";
type ProfileImage<W extends number> = {
  variants: { url: string; width: W; height: number }[];
};

type PublicProfile = {
  username: string;
  displayName: string | null;
  avatar: ProfileImage<96 | 192 | 400> | null;
  cover: ProfileImage<1200 | 2400> | null;
  bio: string | null;
  city: { municipalityId: string; name: string; state: string } | null;
  instagramUsername: string | null;
  memberSince: string;
  badges: { isFoundingSeller: boolean };
  counts: { published: number; sold: number | null };
};

type ProfilePatch = {
  bio?: string | null;
  municipalityId?: string | null;
  instagramUsername?: string | null;
};

type ProfileError =
  | "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID_FIELDS" | "INVALID_IMAGE"
  | "IMAGE_TOO_LARGE" | "IMAGE_TOO_SMALL" | "CONFLICT" | "UNKNOWN";
type ProfileResult<T> = { ok: true; data: T } | { ok: false; code: ProfileError };
type ProfileField = "avatar" | "cover" | "bio";

declare function getPublicProfile(username: string): Promise<PublicProfile | null>;
declare function updateMyProfile(fields: ProfilePatch): Promise<ProfileResult<PublicProfile>>;
declare function setMyProfileImage(
  kind: ProfileImageKind,
  file: File,
): Promise<ProfileResult<PublicProfile>>;
declare function removeMyProfileImage(kind: ProfileImageKind): Promise<ProfileResult<PublicProfile>>;
declare function moderatePublicProfile(
  username: string,
  field: ProfileField,
  change: { action: "hide"; reason: string } | { action: "restore"; reason?: string },
): Promise<ProfileResult<PublicProfile>>;
```

`setMyProfileImage` sube la primera imagen o reemplaza la vigente. `removeMyProfileImage` es idempotente. En la edición de campos, omitir un campo conserva su valor y enviar `null` lo borra. La vista privada del dueño puede consultar su contenido y el estado de moderación aunque la respuesta pública muestre el respaldo.

`memberSince` conserva la fecha de alta del perfil. La insignia se deriva de BR-24. `counts.published` sólo incluye anuncios visibles del titular. `counts.sold` queda en `null` hasta BR-22 y luego cuenta ventas registradas a nombre de quien vendió, sin duplicar una transferencia. La proyección es aditiva y conserva el nombre público y la fecha de alta que ya consume el sitio.

### Migración y verificación propuestas

Agregar los campos nulos, el vínculo al catálogo de municipios, las referencias de medios y la auditoría privada. Mantener la proyección existente durante la transición y mover la página al nuevo lector sin cambiar su URL. Probar RLS de escritura entre cuentas, anonimato de la proyección, variantes y eliminación de EXIF/GPS, reemplazo fallido, edición concurrente, ocultación persistente tras reemplazar, caducidad de firmas y compatibilidad con perfiles existentes. La interfaz y la implementación quedan pendientes de aprobación.

## BR-26. Ficha técnica estructurada

Propuesta P2. Absorbe BR-21 y conserva el contenido ya capturado mientras se incorporan los campos estructurados. Separa la ficha técnica declarada por el vendedor de los documentos privados de BR-09.

| Grupo | Datos propuestos |
| --- | --- |
| Motor | Cilindros, configuración `L`, `V`, bóxer, rotativo o eléctrico, desplazamiento en litros, aspiración y hp declarados. El texto público se deriva, por ejemplo «6.6 L V12 biturbo». En un eléctrico, cilindros, litros y aspiración quedan vacíos. En un rotativo, los rotores no se guardan como cilindros. |
| Tren motriz | Tracción trasera, delantera, integral o 4×4. Transmisión con tipo normalizado y número opcional de velocidades. CVT y motores eléctricos pueden dejar el número vacío. |
| Odómetro | Lectura declarada y unidad, km o millas. La UI presenta la lectura y unidad originales. Una distancia normalizada en kilómetros sirve al orden del catálogo con una sola regla de conversión. |
| Situación legal | Tipo de factura original, refactura o carta factura. Origen nacional, importado legalizado o regularizado. Entidad de emplacado y tenencias al corriente como valor sí/no/desconocido. Son declaraciones, con texto de contexto opcional y una revisión de sus etiquetas con el equipo legal. |
| Acabado y uso | Colores exterior e interior, material interior, volante izquierdo o derecho, número declarado de dueños y tipo de vendedor particular o profesional. El tipo de vendedor es un dato declarativo, distinto del rol o la insignia de fundador. |

### Migración y compatibilidad

1. Agregar valores opcionales con restricciones de dominio en la ficha técnica y situación legal. Guardar las unidades y los valores normalizados por separado. Reutilizar `knownOwnerCount` cuando sea inequívoco y un valor nulo cuando el historial informe un rango o se desconozca.
2. Antes del backfill, inventariar valores históricos de motor, tracción, transmisión, kilometraje, facturas y origen. Migrar sólo correspondencias inequívocas. La distancia en `mileage_km` ya declarada en km se puede copiar a lectura + unidad km. Una mención de millas sin cifra verificable queda para revisión. Los textos legales y de motor sin equivalencia se conservan y se muestran donde corresponda hasta que el titular o staff los complete.
3. Mantener las firmas de las consultas actuales. `PublicListingSummary.engine` conserva el texto legado cuando falten datos para derivarlo. El detalle añade un objeto `specs` con valores opcionales y `engineLabel`, calculado por un único formateador. La proyección pública sigue mostrando únicamente `vinMasked`, sin VIN completo, placas, números de documentos ni enlaces a archivos privados. Los datos de respaldo de BR-09 quedan sujetos a su definición legal.
4. El guardado de la ficha valida las combinaciones de campos y actualiza toda la sección en la transacción actual. Los cambios que necesiten revisión conservan el flujo de staff. La migración debe ser aditiva y reejecutable en local; liberar en staging con respaldo y dry-run después de validar los lectores de la versión publicada.

### Filtros y validación

Extender el mismo predicado de BR-17 con tracción, transmisión (aprovechar `transmission` actual), origen y factura. Usar una lista de claves canónicas compartida entre filtros y facetas. Si un campo está vacío, cuenta en el total general, se excluye al filtrar por ese campo y queda fuera de su propia faceta. El número de velocidades se muestra en ficha, con el tipo de transmisión como filtro inicial.

Probar paridad entre catálogo, total y facetas; conversión consistente entre millas y kilómetros; motores eléctricos y rotativos; perfiles históricos con campos parciales; y ausencia de VIN completo o información documental reservada en las lecturas públicas. La decisión pendiente es el diccionario inicial de equivalencias históricas y las etiquetas legales antes del backfill.

## BR-27. Panel operativo de staff y administración

Propuesta para Release 3. Reúne en una consulta privada los conteos de revisión, las solicitudes pendientes de BR-24, los comentarios con reportes pendientes, las publicaciones activas y los usuarios recientes. Muestra los diez anuncios enviados que llevan más tiempo esperando revisión y las veinte acciones recientes de anuncios y comentarios.

- **Calendario:** la semana inicia el lunes a las 00:00 en `America/Mexico_City`. El cupo usado se toma del registro de primeras publicaciones de BR-24. Cuenta cada primera publicación aunque el anuncio se pause después. Las altas de usuarios cubren siete días móviles.
- **Permisos:** staff y admin leen el resumen mediante un RPC con permisos del invocador y las políticas RLS vigentes. Los conteos privados de BR-24 salen de una función acotada. El directorio de roles y los ajustes del programa son de admin. El panel omite correos, contenido moderado y datos de reportantes.
- **Roles:** usar `listUsersWithRoles(query, offset?)` y `setUserRole(userId, role, reason)`. Cada cambio efectivo registra quién hizo qué y cuándo. Se serializan los cambios para que dos administradores concurrentes no puedan dejar la plataforma sin admin.
- **Programa de vendedores:** leer y actualizar si está activo, el cupo semanal, el límite de anuncios activos por cuenta y las invitaciones por vendedor. Los límites se aplican a operaciones posteriores. Una reducción no retira anuncios ni revoca invitaciones ya emitidas. El panel de CC consume las acciones de servidor. La implementación se prueba con SQL y E2E en la pila aislada.

## BR-28. Mínimos de revisión y puntaje de ficha

Decisión de producto del 2026-12-05. Contrato para implementar: enviar a revisión depende únicamente de los mínimos siguientes; la información adicional mejora el puntaje y no bloquea el envío. Se mantienen autenticación, propiedad, estado editable, acceso vendedor, cupos y permisos existentes. Este cambio no se ha implementado ni desplegado.

### Obligatorio para enviar

- Marca y modelo válidos y relacionados, año válido, kilometraje declarado en km (cero es válido), precio positivo, ubicación válida y transmisión. Conservar límites de dominio existentes. Normalizar unidades mediante BR-26 sin inferir kilometrajes; una ubicación legada válida conserva compatibilidad, sin convertir el backfill municipal en un bloqueo adicional.
- Seis fotos válidas, finalizadas y no marcadas para borrado. No contar reservas, duplicados del mismo medio, archivos temporales ni documentos como fotos. La portada de 1600 px es requisito editorial, no un mínimo de envío.
- Historia del vendedor de al menos 120 caracteres Unicode después de recortar espacios exteriores. No concatenar campos ajenos para alcanzar el mínimo.
- Respuestas explícitas y persistidas a «¿Problemas conocidos?» y «¿Modificaciones?»: `true | false | null`, donde `null` significa sin responder. Si responde sí, al menos una fila válida de defectos o modificaciones, respectivamente. Una fila vacía no cuenta. Si responde no, resolver filas contradictorias antes de guardar, sin borrarlas silenciosamente. No inferir «no» de una lista vacía en anuncios legados.
- Todas las declaraciones vigentes aceptadas y registradas con su versión al enviar.

El RPC de envío vuelve a evaluar estos mínimos bajo la misma transacción; no confía en el cliente ni en un `canSubmit` anterior. Motor, colores, servicio, comprobantes, situación legal, documentos, video y fotos adicionales siguen siendo opcionales. No exigir el score editorial para enviar ni para la aprobación ordinaria.

```ts
type ReadinessItem = {
  key: string;
  label: string;
  level: "required" | "recommended";
  satisfied: boolean;
  hint: string | null;
};
type ListingReadiness = { canSubmit: boolean; items: ReadinessItem[] };
declare function getListingReadiness(listingId: string): Promise<ListingReadiness>;
type ListingCompleteness = {
  score: number; // entero 0–100; suma de earned
  breakdown: { key: string; label: string; points: number; earned: number; hint: string | null }[];
};
declare function getListingCompleteness(listingId: string): Promise<ListingCompleteness>;
```

El resultado de readiness identifica «Obligatorio» y «Recomendado» en la UI. `canSubmit` requiere todos los obligatorios y las guardas operativas; un recomendado incompleto no lo cambia. Reutilizar el contenedor de errores tipados de BR-03 (`AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `INVALID`, `CONFLICT`, `UNKNOWN`) sin devolver un éxito vacío ante fallos. Propietario y staff autorizado leen el desglose privado; un tercero no puede consultar borradores ni inferir su existencia. El visitante de un anuncio publicado recibe solo el score en la proyección pública.

### Puntaje calculado en servidor

Una sola función SQL calcula el score para cuenta, staff, resumen público, catálogo y BR-19. El cliente no envía `score`, `earned` ni pesos. Catálogo filtra, ordena y pagina en SQL por ese mismo resultado; no ordenar una página ya recortada.

Distribución inicial **propuesta**, ajustable por configuración; las decisiones ya fijadas son el rango 0–100, los componentes, los umbrales 85/90 y que el puntaje no bloquee el envío:

| key | label | points | Regla inicial para earned |
|---|---|---:|---|
| datedServices | Servicios con fecha | 15 | 10 por un servicio válido con fecha no futura y descripción; 5 más por un segundo distinto |
| serviceReceipts | Comprobantes de servicio | 10 | Al menos un servicio válido declara comprobante disponible; no equivale a revisión del archivo |
| legalStatus | Situación legal | 10 | 2 por cada dato declarado aplicable: tipo de factura, origen, entidad de emplacado, tenencias y verificación |
| documents | Documentación declarada | 10 | 5 por declarar tarjeta de circulación y 5 por seguro; «no» o «no aplica» explícito y válido también completa el dato |
| engine | Motor | 10 | Datos aplicables de BR-26 completos, o descripción legada explícita válida; no exigir cilindros/litros/aspiración a eléctricos ni cilindros a rotativos |
| drivetrain | Tracción | 5 | Valor válido declarado |
| colors | Colores | 5 | 3 por exterior y 2 por interior |
| photos | Galería de 12 fotos | 15 | 12 o más fotos válidas y distintas; 0 con menos de 12 |
| video | Video | 5 | Al menos un video válido y disponible según el contrato vigente; no basta texto con una URL arbitraria |
| defects | Detalle de problemas | 8 | «No» explícito coherente, o «sí» con todas las filas válidas y descripción concreta del problema |
| modifications | Detalle de modificaciones | 7 | «No» explícito coherente, o «sí» con todas las filas válidas y descripción concreta del cambio |
| **Total** | | **100** | |

Cada componente aplica fracciones internas fijas de su peso, redondeadas hacia abajo; el resto se gana al completar el componente. Así los pesos configurables mantienen `0 <= earned <= points`, la suma de `points` es exactamente 100 y la suma de `earned` es `score`, sin denominadores variables por anuncio. Un dato ausente no gana puntos. Las respuestas negativas veraces no reducen la completitud de los datos legales ni incentivan inventar defectos o modificaciones. No contar más veces el mismo servicio o foto. Los criterios indican información aportada, no calidad mecánica, legalidad verificada ni certificación.

BR-26 aporta situación legal, motor y datos documentales estructurados. BR-09 permanece en pausa: este contrato no habilita carga ni publicación de documentos privados. «Comprobante disponible» es una declaración; si se habilita verificación documental en el futuro debe tener un estado independiente. No inventar campos ni otorgar puntos por módulos ausentes: inventariar el esquema, agregar campos opcionales necesarios y completar la compatibilidad antes de activar el score público. Conservar textos legados y migrar solo correspondencias inequívocas.

Pesos enteros no negativos, claves conocidas y total 100, validados atómicamente en servidor. Solo admin con permiso editorial los modifica; registrar actor, motivo, valores anteriores/nuevos y versión. `editorialMinScore` es entero 0–100 con defecto 85. El umbral del distintivo es **90**, independiente. Cambiar pesos invalida/recalcula score, resumen, orden y selección editorial como una única revisión visible; no servir mezcla de versiones. Recalcular también al editar servicios, declaraciones, ficha técnica, medios o documentación. No guardar score histórico como si fuera vigente.

`PublicListingSummary` añade `completenessScore: number` (0–100). Mostrar **«Ficha completa»** si `completenessScore >= 90`; no inventar 0 durante errores o para respuestas de una versión anterior: omitir temporalmente el distintivo si falta el campo. Añadir `sort: "most_complete"`, etiqueta **«Más completos»**, a las opciones allowlisted del catálogo, conservando filtros y conteos. Orden: score descendente, publicación descendente con nulos al final, UUID ascendente. Resumen, tarjeta y ficha deben coincidir; el score no revela documentos privados, VIN ni motivos de moderación. La disponibilidad pública sigue limitada a anuncios publicados y visibles.

### Criterios de aceptación

- Pruebas SQL del envío con cada obligatorio ausente; historia 119/120; 5/6 fotos; km=0; respuestas nulas, sí sin filas, no con filas contradictorias y declaraciones incompletas. Con todos los mínimos y sin recomendados, se puede enviar.
- Probar edición entre lectura y envío: la transacción rechaza datos que dejaron de cumplir. Anuncios legados no reciben falsos «no» ni se despublican automáticamente por un backfill.
- Score en 0/100, límites por componente, pesos cuya suma no es 100, claves desconocidas, configuración no autorizada, duplicados y eléctricos/rotativos. Confirmar que el badge aparece en 90 y no en 89, y elegibilidad editorial en 85 y no en 84 con pesos por defecto.
- Verificar 11/12 fotos para score, 5/6 para envío/editorial y portada 1599/1600 px para editorial. Publicar con seis fotos y score bajo no implica elegibilidad editorial.
- Probar orden estable en empates y paginación combinada con filtros; paridad del score en resumen, detalle y staff. Editar y cambiar pesos debe actualizar selección y cachés, incluidas fijaciones que dejaron de calificar.
- E2E del vendedor que completa solo mínimos, mejora voluntariamente la ficha y ve su desglose; catálogo «Más completos», badge y ausencia de filtraciones entre cuentas. Preservar exclusiones de ocho semanas, historial real y deduplicación editorial.

## BR-29. Asistente opcional con IA — solo propuesta

No implementar, contratar ni activar servicios con esta propuesta. BR-28 funciona íntegramente sin IA. La IA no asigna score, no publica ni aprueba anuncios y no sustituye validación ni moderación.

### Flujo propuesto

1. El vendedor elige texto libre o dictado. Mostrar antes qué datos saldrán a un proveedor y pedir una acción explícita. Extraer únicamente hechos expresados hacia sugerencias tipadas por campo, con fragmento de origen; unidades ambiguas o datos contradictorios quedan pendientes. No completar especificaciones a partir de marca/modelo/año ni de conocimientos del modelo.
2. Presentar valor actual, propuesta y origen **campo por campo**, incluyendo filas de servicio, defectos y modificaciones. Cada campo exige aceptar, corregir o descartar; nada preseleccionado ni guardado automáticamente. Detectar ediciones concurrentes y volver a confirmar los campos afectados. Guardar únicamente lo aceptado mediante el mismo backend validado del formulario; declaraciones legales siempre manuales.
3. A petición del vendedor, clasificar fotos (exterior, interior, motor, detalle, otra) y señalar desenfoque, oscuridad, duplicados o encuadre insuficiente. Usar primero controles deterministas de resolución, MIME, EXIF y duplicados; la IA ofrece avisos revisables, no diagnósticos mecánicos ni autenticidad. No borrar, retocar daños ni rechazar fotos automáticamente. El vendedor confirma categorías y portada.
4. Ofrecer por separado mejorar claridad de la historia. Mostrar original y versión propuesta; preservar cifras, negaciones, defectos, incertidumbre y todos los hechos. No añadir mantenimiento, ausencia de choques o garantías no declaradas. Rechazar para revisión cualquier hecho nuevo detectado; nunca afirmar que un filtro automático garantiza fidelidad. El vendedor confirma la historia como un campo completo.

### Proveedor y presupuesto orientativo

Proveedor propuesto: **OpenAI API**, desde servidor, con `gpt-6.1-terra` para extracción, clasificación visual y redacción; `gpt-live-transcribe` para dictado opcional. Evaluar con ejemplos de español de México, unidades, ruido y fotos reales autorizadas antes de elegir snapshot. Las fuentes consultadas el 2026-12-05 marcan modelos mini anteriores como deprecated; no basar una integración nueva en ellos.

Precios Standard consultados: Terra **USD 1/1 M tokens de entrada** y **USD 5/1 M de salida**; dictado **USD 0.017/minuto**. Fuentes: [modelo de texto e imagen](https://developers.openai.com/api/docs/models/gpt-6.1-terra), [transcripción](https://developers.openai.com/api/docs/models/gpt-live-transcribe).

Ejemplo de estimación propia por anuncio: 12 fotos reducidas, presupuesto de 24,000 tokens visuales facturados + 6,000 tokens de texto/instrucciones, 3,000 tokens de salida facturable agregada (incluido razonamiento, si se usa), y 3 minutos de dictado. Texto/visión: `30,000 × 1 / 1,000,000 + 3,000 × 5 / 1,000,000 = USD 0.045`; audio: `3 × 0.017 = USD 0.051`; total aproximado **USD 0.096**, redondeado a **USD 0.10 por anuncio**, o **USD 0.05 sin dictado**. Reservar hasta **USD 0.20** para una repetición equivalente. Las 24,000 unidades visuales son una hipótesis de presupuesto, no una tarifa fija por foto: medir tokens reales por tamaño/detalle. No incluye impuestos, almacenamiento, transferencia, procesamiento de imágenes ni desarrollo; sin conversión MXN fija. Configurar topes de duración, imágenes, salida, reintentos y gasto por cuenta/mes. Al alcanzar el tope se vuelve al formulario manual, sin cobros ilimitados ni reintentos automáticos en bucle.

### Datos, retención y desactivación

- Enviar solo texto seleccionado y campos necesarios para extraer/revisar, audio durante dictado consentido y copias reducidas de fotos elegidas. Quitar EXIF/GPS antes de transmitir; detectar y ocultar placas/rostros localmente o pedir recorte antes de enviar. No enviar identidad de cuenta, correo, contraseña, tokens, coordenadas precisas, VIN, facturas, identificaciones, documentos privados ni notas staff. Si texto/audio contiene datos sensibles incidentales, advertir para corregirlos; no prometer una redacción perfecta. Sin URLs públicas duraderas ni credenciales de Storage para el proveedor.
- Propuesta DRVN: audio en memoria y borrado al terminar/cancelar; temporales cifrados solo si son necesarios, eliminación máxima en 24 h mediante tarea con verificación. Sugerencias no aceptadas expiran en 24 h o al descartarlas. El contenido aceptado sigue la retención normal del anuncio. Telemetría durante 30 días solo con identificador técnico, modelo, consumo, latencia y error, sin prompts, audio, fotos ni respuestas completas. No incluir contenido sensible en logs o reportes de errores.
- OpenAI indica que los datos API no se usan para entrenar por defecto y que los registros de abuso pueden conservar contenido hasta 30 días. Usar Responses en primer plano con `store:false`, sin Conversations/Files persistentes ni background; esto no elimina por sí solo los registros de abuso ni todas las retenciones de caché. Zero Data Retention requiere elegibilidad y configuración. Confirmar expresamente el régimen del endpoint de transcripción en tiempo real antes de habilitar dictado; no extrapolarle la política del endpoint HTTP de audio. Existen excepciones de seguridad para imágenes. Fuente: [controles de datos](https://developers.openai.com/api/docs/guides/your-data).
- Apagado global de servidor `AI_ASSISTANT_ENABLED=false` por defecto, más interruptores independientes para texto, fotos y dictado y preferencia del vendedor. Apagar bloquea llamadas nuevas y trabajos en cola; cancelar lo activo cuando el proveedor lo permita, borrar temporales y mantener los datos ya confirmados. No puede retirar solicitudes ya recibidas por el proveedor fuera de su política. Quitar credenciales del entorno al retirar la función. El formulario, readiness, score y envío manual siguen funcionando; caída del proveedor no bloquea publicar por el flujo normal.

Antes de aprobar BR-29: revisar costo real, exactitud campo por campo, conservación de negaciones, texto malicioso incrustado en fotos/documentos, aislamiento entre cuentas, borrado de temporales, apagado durante una solicitud y ausencia de hechos añadidos. Las respuestas del modelo son datos no confiables y no ejecutan instrucciones, SQL ni herramientas. La compra de servicios y el piloto quedan para una autorización posterior.
