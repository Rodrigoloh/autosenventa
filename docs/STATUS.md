# Estado de DRVN

Actualizado: 2026-11-30.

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
