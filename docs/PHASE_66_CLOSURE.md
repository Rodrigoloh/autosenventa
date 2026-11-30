# Fase 6.6 — Rich Listings & Conversation

Revisión técnica: 2026-11-30. El cierre requiere completar los checks de DB y navegador descritos abajo antes de implementar Fase 7.

## Estado encontrado

El árbol de trabajo estaba limpio. Ya existían la ficha enriquecida opcional, VIN normalizado y enmascarado en la proyección pública, videos externos, galería, comentarios/respuestas, votos, reportes y moderación con auditoría. Los documentos de estado y README describían una fase anterior.

## Correcciones

- Migración incremental `202608030002_rich_listing_closure.sql`: los lectores públicos usan el RPC de comentarios con username, conteos y permisos derivados de `auth.uid()`. No recibe UUID de autores o votantes. Las tablas de comentarios, votos, reportes y auditoría son legibles sólo por staff; los videos crudos sólo por propietario/staff. La proyección pública mantiene VIN enmascarado y omite paths de video.
- El RPC de conversación incluye recursivamente todos los antecesores necesarios para mostrar respuestas publicadas. Los nodos ocultos/eliminados tienen texto sustituto y no ofrecen acciones. Nunca devuelve su texto moderado, incluso a staff que consulta el endpoint público.
- `save_listing_rich` bloquea el anuncio con `FOR UPDATE`, comprueba propietario/estado/borrado y reemplaza todas las secciones dentro de una transacción. Las listas de columnas admitidas son cerradas. Un error revierte también los singleton y los borrados previos. Si una transición obtiene primero el bloqueo, el guardado revalida el nuevo estado y falla; si el guardado obtiene primero el bloqueo, la transición espera su commit.
- El formulario llama una sola vez al RPC; no descarta filas incompletas ni videos sobrantes para aparentar éxito. Muestra el fallo de guardado y conserva el contenido persistido anterior. La ficha enriquecida sigue siendo una unidad separada del formulario de datos básicos.
- La FK de defecto/foto pone únicamente `photo_id` en NULL al eliminar la foto; preserva el defecto y su anuncio.
- La galería restaura el foco al disparador, incluido “Ver foto”, mantiene el foco dentro del diálogo y no reinicia el foco al cambiar de imagen. Los hilos limitan la sangría y los formularios se ajustan al ancho móvil.
- Staff puede leer detalles de equipamiento, modificaciones, defectos, servicios, elementos incluidos y documentación, además de abrir la foto asociada y los enlaces de videos. El VIN completo permanece en la revisión privada.
- Dependencias: Next y eslint-config-next 16.4.6, Sharp 0.35.6 y Zod 4.6.6. Next y la aplicación comparten una sola instalación de Sharp, evitando el conflicto de DLL reproducido en Windows. Las versiones incluyen las correcciones señaladas por la auditoría ejecutada durante el cierre.

## Documentos privados: alcance real

Existe el bucket privado `listing-documents` con límite de 20 MiB y MIME PDF/JPEG/PNG. La política permite cargar al propietario mientras el anuncio es editable y leer al propietario/staff. La ficha almacena declaraciones sobre documentación y `document_available` en servicios: ese booleano no acredita que exista un archivo cargado ni revisado.

No existe todavía una interfaz de carga/listado/descarga, tabla de metadatos que vincule comprobantes con servicios, validación binaria/cuarentena, reemplazo/borrado con limpieza de huérfanos, auditoría de revisión documental ni política de retención. Tampoco hay carga propia/transcodificación de video: el formulario admite enlaces externos. Esos flujos quedan pendientes; no deben anunciarse como funcionalidades terminadas.

Los archivos sensibles nunca deben pasar al bucket de fotos ni a una proyección pública. Las URLs firmadas, cuando se implemente su interfaz, deben emitirse después de verificar propietario/staff y tener vigencia corta.

## Verificación

La suite SQL cubre permisos, VIN, comentarios, antecesores moderados, rollback de guardado, guardado válido, estado no editable y eliminación de la foto sin perder el defecto. Las suites E2E amplían navegador/móvil y API multiusuario/Storage; la prueba de concurrencia usa dos conexiones y comprueba el bloqueo real en PostgreSQL.

Resultados de ejecución y limitaciones: ver `STATUS.md`. Las pruebas añadidas no equivalen a validación hasta ejecutarlas satisfactoriamente.

## Propuesta de Fase 7 — Comunidad / Spots (sin implementar)

MVP: directorio de lugares públicos de interés automotriz, con propuesta por miembros, revisión previa de staff, favoritos y reportes. La página Comunidad agrupa novedades editoriales y spots aprobados. Evitar por ahora chat, mensajes privados, eventos, check-ins en tiempo real y seguimiento de ubicación.

| Ruta | Función |
| --- | --- |
| `/comunidad` | Entrada editorial y spots recientes aprobados |
| `/spots` | Directorio filtrable por ciudad, categoría y búsqueda |
| `/spots/[slug]` | Ficha publicada con fotos, ubicación pública y normas |
| `/cuenta/spots` | Propuestas propias y estado de revisión |
| `/cuenta/spots/nuevo` | Crear borrador |
| `/cuenta/spots/[id]/editar` | Editar borrador o cambios solicitados |
| `/staff/spots` | Cola de revisión, búsqueda y reportes |
| `/staff/spots/[id]` | Revisar contenido, solicitar cambios, publicar/ocultar |

Modelo propuesto:

- `spots`: id, slug, autor privado, título, descripción, categoría, ciudad/estado, dirección y coordenadas de un lugar público, horarios/enlace opcionales, estado y fechas. Estados: draft, submitted, in_review, changes_requested, published, hidden, archived.
- `spot_media`: vínculo al spot, path privado, orden, portada, estado de validación y atribución. Reutilizar el flujo probado de fotos, no su tabla ni sus políticas de anuncios.
- `spot_favorites`: clave única `(spot_id,user_id)`, lectura propia y conteo público agregado.
- `spot_reports`: reportante privado, motivo, detalle, estado de revisión; sin lectura pública.
- `spot_moderation_events`: actor privado, transición/acción, motivo y timestamp; append-only, lectura staff.

Permisos: anónimo sólo obtiene proyecciones de spots publicados con username y medios aprobados. Miembro crea y edita sus borradores/cambios solicitados, envía a revisión, guarda favoritos y denuncia. Cambios a contenido publicado generan una revisión pendiente, sin sobrescribir lo visible. Staff reclama revisión y publica, devuelve, oculta o archiva mediante RPC auditado; admin administra roles. Los permisos se calculan por sesión y se hacen cumplir en RLS/RPC, con bloqueo de fila para transiciones concurrentes.

Moderación: revisión previa de exactitud, acceso público, derechos de imágenes, spam y exposición de domicilios/datos personales; motivos obligatorios al ocultar/rechazar; reportes deduplicados y auditados. No publicar ubicaciones de viviendas, autos particulares ni presencia de personas. Añadir límites de envío y longitud en servidor. Los comentarios de spots pueden quedar para una iteración posterior y reutilizar el contrato seguro de conversación, con tabla y permisos específicos.

Criterio de aceptación: RLS multiusuario, proyecciones sin identidades privadas, transición concurrente segura, pipeline de medios con limpieza, cola staff, reportes y recorridos móvil/teclado. Implementación sólo mediante petición separada y después de validar 6.6.
