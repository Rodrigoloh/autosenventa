# Contrato de BR-28 para Diseño

1. Readiness usa `brand`, `model`, `year`, `mileage`, `price`, `location`, `transmission`, `photos`, `story`, `knownIssuesAnswer`, `knownIssuesRows`, `modificationsAnswer`, `modificationsRows`, `attestations` y `publicUsername`. Las filas aparecen con Sí. Los controles operativos conservan su código. Las recomendaciones llevan prefijo `recommended.`.
2. Cada `hint` es texto para mostrar. Historia y fotos indican cuánto falta. `steps` distingue el avance obligatorio y recomendado.
3. Sustituir el cálculo simulado por `@/lib/br28-draft` y usar `draftCompleteness(draft, { photoCount, weights, taxonomy, today })`. Obtener pesos al cargar con `getListingCompletenessWeights()` y pasarlos al cliente. Pasar la validez marca/modelo desde las taxonomías cargadas. El servidor calcula desde lo guardado. Los campos obligatorios aportan 40 y las recomendaciones 60. Username y declaraciones son controles de envío. El detalle adicional de problemas puntúa con dos filas o una foto vinculada. Las modificaciones ganan puntos si las filas incluyen descripción.
4. Guardar `brand_text` y `model_text` para texto libre y limpiar los IDs sustituidos. Los IDs de catálogo deben estar relacionados. Al aprobar se normaliza y reutiliza o crea la taxonomía canónica.
5. Guardar `has_known_issues` y `has_modifications` como booleano o null en `save_listing_rich`. Inicializar desde esas columnas sin inferir del texto legado.
6. `listing_flaws.category` acepta las diez claves de modificaciones y conserva los datos anteriores. El título sigue siendo necesario.
7. Enviar `legal_origin` (`national`, `legalized_import`, `regularized`) y `registration_region` dentro de `listing_documentation`.
8. Enviar las cuatro declaraciones con la versión `2026-07-20-v1`. Se registran junto con el envío.
9. Guardar `last_step` como entero 1–7 en el borrador. Null representa borradores anteriores.
10. `PUT /api/account/service-receipt/:serviceId` adjunta PDF, JPEG, PNG o WebP de hasta 4 MiB con cuerpo binario. `GET` descarga con sesión de propietario o staff. `DELETE` quita el adjunto y permite retirar la fila. El puntaje usa `document_available`.
11. Convertir millas a km al guardar. La unidad de entrada sigue siendo local hasta BR-26.
12. Enviar UUID en `listing_service_records[].id` para conservarlo al guardar y vincular el adjunto. Las filas omitidas se retiran. Para eliminar una fila con archivo, quitar primero el archivo.

El catálogo usa `sort=most_complete`, el resumen devuelve `completenessScore` y el distintivo aparece desde 90. BR-19 usa el mismo score con umbral editable inicial de 85, seis fotos válidas y portada de 1600 px. Conserva el historial y las fijaciones vigentes que sigan calificando.

En backend/br-30, el borrador acepta transmission_speeds (smallint nullable, 3–10). El importador asigna auto.velocidades a ese campo. Es opcional para el envío y el puntaje.
