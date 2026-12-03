# Estado de DRVN

Actualizado: 2026-12-02.

## Fase 6.6 — Rich Listings & Conversation

Fase 6.6 validada localmente. Comunidad / Spots queda como propuesta para una petición separada.

El repositorio ya incluye autenticación y perfiles, borradores, fotos privadas, envío/revisión staff, publicación y controles posteriores, catálogo público, ficha enriquecida, videos externos y conversación moderada. El árbol de trabajo estaba limpio al iniciar esta revisión.

El detalle de hallazgos, correcciones, alcance documental y propuesta de Fase 7 está en [PHASE_66_CLOSURE.md](PHASE_66_CLOSURE.md).

## Verificación local

- Migraciones: 19 aplicadas desde cero, incluido 202608030002; seed completado.
- DB tests: PASS, 318 aserciones en 8 archivos, incluido payload nulo.
- npm test: PASS, 19/19.
- Typecheck: PASS.
- Lint: PASS, sin errores ni warnings, excluyendo artefactos generados.
- Build de producción: PASS, 29 rutas; salida aislada con DRVN_BUILD_DIR.
- git diff --check: PASS.
- Auditoría de dependencias de producción (`npm audit --omit=dev`): 0 vulnerabilidades reportadas.
- E2E: PASS, 21/21 en Chromium de Playwright con el lockfile definitivo. Incluye privacidad y concurrencia, edición atómica, moderación, revisión staff y galería móvil a 375 × 812.

Se usó una pila Supabase local aislada (drvn-phase66, puertos 56320–56329), conservando la base existente. Windows reservó los puertos 55321–55324 habituales; el CLI necesitó un perfil temporal por un error de configuración global. Docker se recuperó tras una desconexión durante la descarga de imágenes. El primer intento de navegador falló al lanzar Chrome local; se instaló Chromium de Playwright. El build necesitó acceso a Google Fonts. Estos incidentes de entorno no se presentan como pruebas de producto aprobadas.

Para evitar interferir con otro build local, Next admite DRVN_BUILD_DIR y Playwright E2E_OUTPUT_DIR. Los archivos de entorno y artefactos de pruebas permanecen ignorados por Git. No se ejecutaron commit, push, db push remoto ni deploy.

Se corrigió un conflicto nativo en Windows entre dos versiones de Sharp. Next/eslint-config-next quedaron en 16.4.6, Sharp en 0.35.6 y Zod en 4.6.6; se actualizaron además baseline-browser-mapping, nanoid y source-map-js dentro de sus rangos compatibles. Next y la app resuelven la misma instalación de Sharp. No se usó `npm audit fix --force`.

## Pendientes explícitos

- Documentos privados: existe bucket/RLS y declaración de disponibilidad; faltan interfaz, metadatos/vínculos, validación binaria, revisión, limpieza y retención.
- Videos: enlaces externos; no carga/transcodificación propia.
- SMTP real y ejecución en staging remoto no verificados en este cierre local.
- Comunidad / Spots, ofertas y pagos requieren trabajo separado.

## E2E en Windows con Docker Desktop

Si PostgreSQL registra `could not fork new process for connection` y Auth devuelve HTTP 500, revisa la columna PIDS de `docker stats --no-stream`. Studio y pg_meta llegaron a acumular casi 16,000 tareas entre dos pilas. Si vuelven a crecer durante las E2E, detén temporalmente sólo Studio y pg_meta de la pila afectada. La suite no los usa. Sirve la app, Auth y Mailpit con URLs de localhost y deja PostgreSQL, Auth, Storage y los volúmenes activos.

## Antes del lanzamiento público

- [ ] Contratar Supabase Pro antes del lanzamiento o cuando el uso se acerque a los límites de Free, lo que ocurra primero. Pro amplía las cuotas de transferencia, evita la pausa por inactividad e incluye respaldos diarios de la base de datos.
- [ ] Confirmar que los respaldos diarios estén disponibles y ensayar su restauración en un proyecto aislado. Incluir un respaldo y una prueba de recuperación de los archivos de Storage por separado.
- [ ] Revisar las métricas reales de almacenamiento y transferencia, tanto con caché como sin ella, y contrastarlas con las cuotas del plan.
- [ ] Crear un proyecto de producción separado de staging, con credenciales y configuración propias.
- [ ] Obtener revisión jurídica del aviso de privacidad, incluida la retención de mensajes de contacto y el tratamiento de datos personales.
- [ ] Verificar el dominio y los registros DNS de Resend. Probar envío y recepción de respuestas con buzones de prueba.

Durante la construcción y las pruebas se usa Supabase Free. El diseño de BR-07 genera la imagen normalizada y sus variantes con Sharp y las guarda en Storage estándar, sin depender de transformaciones del proveedor. Si la carga requiere un objeto temporal, se elimina tras finalizar o se recupera mediante limpieza de huérfanos. Staging usa fotos ficticias pequeñas y un conjunto acotado de datos. Las pruebas de volumen se ejecutan en una pila local aislada.

Si staging se pausa por inactividad, abrir el Dashboard de Supabase, seleccionar la organización y el proyecto de staging, pulsar **Resume project** y confirmar. Una vez activo, comprobar la API y Storage antes de retomar las pruebas. Supabase documenta una ventana de un año para reanudar desde el Dashboard. No programar tráfico artificial para evitar la pausa. [Guía de reactivación](https://supabase.com/docs/guides/platform/free-project-pausing) · [Respaldos de Supabase](https://supabase.com/docs/guides/platform/backups)
