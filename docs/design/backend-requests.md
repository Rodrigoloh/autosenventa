# Solicitudes para backend

- **De:** Diseño y frontend
- **Para:** Codex, a través de Rodrigo
- **Base revisada:** `25b7605`

Las formas propuestas son un punto de partida; Codex define el esquema y los permisos finales. Nada de esto se ha implementado en `design/auditoria`.

**Prioridad:** P0 bloquea una tarea principal; P1 bloquea una fase o parte de ella; P2 es una mejora.

| ID | Solicitud | Prioridad | Fase | Estado |
|---|---|---|---|---|
| BR-00 | Datos de ejemplo y acceso a la pila aislada | P1 | 1–2 | Nueva |
| BR-01 | Contacto con el vendedor | P0 | 2B | Necesita decisión de producto |
| BR-02 | Conservar el destino después del registro | P1 | 4A | Nueva |
| BR-03 | Resultado de las acciones de conversación y moderación | P1 | 3 | Nueva |
| BR-04 | Guardado estructurado de la ficha enriquecida | P1 | 4B | Nueva |
| BR-05 | Versiones para comparar en la revisión | P1 | 5A | Nueva |
| BR-06 | Datos completos y portada en el perfil | P1 | 2A | Nueva |
| BR-07 | Variantes de imagen y caché segura | P1 | 2A y 2B | Nueva |
| BR-08 | Catálogo filtrado y paginado | P1 | 2A | Nueva |
| BR-09 | Documentos y comprobantes privados | P1 | 4C y 5B | Necesita decisión legal |
| BR-10 | Contrato de Spots para la UI | P1 | 7 | Nueva |
| BR-11 | Imagen para compartir cada anuncio | P2 | 6 | Nueva |
| BR-12 | Encuadre, categoría y pie de foto | P2 | Posterior | Opcional |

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

**Decisión de producto:** elegir entre WhatsApp, un formulario con reenvío por correo, mensajes dentro de DRVN u otra opción. Recomendamos evaluar primero el **formulario con reenvío**, porque no muestra datos personales en la página. Si se elige WhatsApp, el vendedor debe dar su consentimiento explícito. Un número dentro de un enlace de WhatsApp queda a la vista de quien lo recibe.

**Forma propuesta para el formulario:**

```ts
contactSeller({ listingId, message, idempotencyKey })
// -> { ok: true }
// -> { ok: false, code: "unauthenticated" | "unavailable" | "rate_limited" | "invalid" | "unknown", fieldErrors? }

// En los datos públicos del anuncio:
contactAvailable: boolean
```

**Condiciones:** comprobar en el servidor que el anuncio sigue publicado. No exponer el correo del vendedor. Incluir límites, protección contra spam, denuncias y registro mínimo. Definir si el comprador necesita una cuenta, cómo se compartiría su correo al responder y cuánto tiempo se guarda el mensaje. El envío real depende de que se valide el SMTP.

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

## BR-11. Imagen para compartir cada anuncio

**Para qué:** muchas visitas llegarán desde redes. Las URLs firmadas vencen y no sirven como imágenes OG estables. El título, el precio y la descripción usarían las lecturas públicas actuales.

**Necesitamos:** una ruta pública estable que entregue una imagen de 1200 × 630 **solo si el anuncio está publicado**, por ejemplo `/og/autos/{id}`. Diseño puede hacer la composición si el backend ofrece una lectura segura de la portada.

**Condiciones:** usar una imagen genérica si no hay portada; seguir la política de caché y metadatos de BR-07; definir el comportamiento al pausar un anuncio. **Las redes pueden conservar una copia aunque DRVN retire la imagen.** Esto debe reflejarse en la política de privacidad y en las expectativas del vendedor. Las URLs legibles son una decisión aparte; `/autos/{uuid}` debe seguir funcionando o redirigir.

## BR-12. Encuadre, categoría y pie de foto (opcional)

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

**Condiciones:** los campos serían opcionales y editables solo cuando el anuncio lo permita. Limitar la longitud, moderar los textos y mantenerlos separados: un pie de foto no reemplaza al texto alternativo. Los documentos **nunca** se guardan como fotos del anuncio. Codex puede cambiar los nombres de las categorías. La dirección A funciona sin esta solicitud.
