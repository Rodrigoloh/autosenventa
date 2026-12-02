# Medios de anuncios y entorno de Diseño

## BR-00 · Pila persistente local

La pila de Diseño usa ID Docker `drvn-design-local`, API 57321, PostgreSQL 57322 y Mailpit 57324. Es independiente de la base compartida y de E2E. El seed se ejecuta desde la raíz con `node scripts/seed-design-local.mjs` y exige el estado local de la CLI en `.local-design/local-status.json`. No acepta URLs remotas. El seed está destinado a una pila recién preparada. Volver a ejecutarlo rota las contraseñas de las cuentas de ejemplo. No se debe ejecutar mientras Diseño esté haciendo recorridos.

La aplicación de Diseño puede arrancar en el puerto 3000 con las cuatro variables de aplicación de `.env.design.local`. Las credenciales se entregan fuera de Git. La clave service role sólo puede cargarla el servidor de esa pila. No copiarla a una variable NEXT_PUBLIC. Las imágenes son ilustraciones sintéticas de prueba, creadas con SVG y Sharp. Se mantiene el volumen de la pila separado de las pruebas destructivas.

## BR-07 · Contrato para Diseño

La ficha pública devuelve `sources` opcional por foto, con claves `card`, `cover`, `gallery` y `thumb` (se conservan los alias `detail` y `thumbnail`), cada una con `{url,width,height}` cuando está disponible. `signedUrl` sigue siendo la foto de galería o el respaldo legado. En el catálogo `url` usa la variante de tarjeta cuando existe. La tarjeta utiliza 4:3 hasta 640 × 480. El detalle y la galería conservan el encuadre original con máximos de 1600 y 2400 px. Las miniaturas conservan el encuadre hasta 240 px. No se amplían las imágenes. El flujo actual escribe WebP y el generador permite comparar AVIF sin duplicar los archivos en Storage.

Se orienta y recodifica cada salida sin EXIF, GPS ni XMP. La base registra el manifiesto y cambia la foto principal en una transacción. El original de carga se retira después del commit; si falla, su ruta queda en la cola privada `listing_photo_source_cleanup`. `node scripts/cleanup-listing-sources.mjs` lista el número de pendientes con `LISTING_MEDIA_CLEANUP_URL` y `LISTING_MEDIA_CLEANUP_SERVICE_ROLE_KEY`. Para ejecutar el borrado se requieren `--apply` y `--confirm-origin=<origen exacto>`.

Las firmas públicas duran dos horas y los objetos nuevos tienen una hora de caché normal. Las consultas sólo entregan firmas de anuncios publicados y vuelven a verificar su estado después de firmar. Una firma emitida antes de una pausa, y sus respuestas cacheadas, pueden seguir funcionando. El esquema actual no tiene estado sold; cualquier futura venta deberá retirar el estado published para cortar la entrega de firmas nuevas. Las firmas privadas mantienen su duración anterior.

## Regeneración propuesta para fotos existentes

Primero listar y medir un lote pequeño sin escribir. Usar un proceso administrativo con credenciales de servidor que lea una foto por vez, genere y verifique las variantes, y suba las salidas a rutas nuevas. Cambiar el manifiesto y la foto principal con comparación de la ruta anterior y bloqueo de la fila; así un borrado o edición concurrente invalida un lote desactualizado. Registrar la ruta anterior para limpieza sólo tras el commit. Repetir por lotes reanudables y reconciliar candidatos antiguos de Storage contra los manifiestos y reservas antes de eliminar cualquier objeto. Verificar en local dimensiones, EXIF y retirada de acceso; estimar bytes antes de un backfill remoto. El backfill no se ejecutó.

Benchmark reproducible con `node_modules/.bin/tsx.cmd scripts/benchmark-listing-variants.mts`. Mide CPU de proceso y tiempo real por foto sobre un JPEG sintético de 3000 × 2000, sin I/O de Storage.

Medición local del 2 de diciembre de 2026, media de tres fotos después de calentar cada codificador. WebP tomó 3,01 s de tiempo real y 2,28 s de CPU, con 1,71 MB de salida acumulada. AVIF tomó 20,11 s de tiempo real y 72,69 s de CPU acumulada entre hilos, con 0,94 MB de salida. Son resultados del fixture sintético con Docker activo, no una estimación de latencia de producción.
