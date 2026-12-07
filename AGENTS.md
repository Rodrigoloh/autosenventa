
## Presupuesto de trabajo
- Pruebas: durante el desarrollo, solo las SQL y E2E de lo que cambiaste. La suite completa, solo al armar una candidata de release y si te lo piden.
- Pila de Supabase: reutiliza la que ya esté corriendo. No la reinicies ni la recrees salvo que falle, y no levantes pilas nuevas sin necesidad.
- Lectura: lee solo los archivos que vas a tocar y sus contratos. No recorras el repositorio completo.
- Commits: haz commit y push de avances parciales al terminar cada paso, para no perder trabajo si te quedas sin cuota.
- Fallas: si una prueba falla dos veces por la misma causa, detente y repórtalo en lugar de seguir intentando.
- Una tarea por ronda: termina, haz push y reporta antes de empezar la siguiente.
- Reportes de menos de 15 líneas: qué hiciste, el hash, qué falló y qué sigue. Sin repetir el contrato completo.
- Al terminar cualquier prueba, ejecutar siempre supabase stop sobre la pila local utilizada.
- Supabase CLI fija: devDependency supabase@2.112.0. Usar npm run supabase -- <comando>. Evitar npx sin versión: 3.5.0 falla en la migración INEGI antigua.
- E2E locales: arrancar la pila con SUPABASE_AUTH_SITE_URL=http://localhost:3217 (el puerto de E2E_APP_URL) para que los correos con {{ .SiteURL }} apunten a la app de pruebas; config.toml conserva 127.0.0.1:3000 para desarrollo.
- Todos los comandos CLI del proyecto pasan por npm run supabase -- <comando> o npm run test:sql; scripts/supabase.mjs fija SUPABASE_PROFILE=supabase sin modificar ~/.supabase/profile (auto-traders-new).
- Con Supabase CLI 2.112.0, 202612040005_inegi_municipality_centroids.sql requiere BEGIN/COMMIT explícitos por LOCK TABLE. Conservarlos también en el generador. No reaplicar en staging: ya está registrada.
