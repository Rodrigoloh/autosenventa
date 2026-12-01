# Auditoría de UI/UX

- **Fecha:** 2026-11-30
- **Base:** `25b7605` (cierre de la Fase 6.6)
- **Rama:** `design/auditoria`
- **Alcance:** solo diagnóstico. No se modificó la UI.

## 1. Resumen

La base funciona: permisos, estados de revisión, galería con teclado y datos del auto. Los problemas más graves son cuatro:

1. **El comprador no puede contactar al vendedor.** «Contactar al vendedor» abre un perfil que no ofrece ningún medio de contacto.
2. **No se puede llegar al registro desde la interfaz.** Ningún enlace apunta a `/registro`. Esto frena a vendedores y a quienes quieren comentar.
3. **La ficha enriquecida se captura como texto con formato técnico.** Pide separar datos con `|`, valores como `yes/no` y el UUID de una foto.
4. **No hay un sistema visual único.** Lo público es oscuro y usa `zinc`; cuenta, staff y acceso son claros y usan `stone`. Además, dos reglas globales anulan colores de borde y de foco.

## 2. Método y límites

- Se leyeron las páginas, los componentes, los estilos y las consultas que alimentan la UI.
- Se recorrieron **37 casos a 390 × 844 y 1440 × 900 (74 capturas)**. Cubren todas las páginas del build, además de estados vacíos, 404, redirecciones por permisos y anuncios bloqueados. `/auth/callback` no tiene interfaz y no se recorrió.
- La app corrió con el build de producción en el puerto 3001. Los datos salieron de un **servidor Supabase simulado, ficticio y de solo lectura**, que no está en el repo. No hubo conexión con la base de Codex ni se usaron sus llaves.
- La sesión también era simulada. **Esto no valida autenticación, RLS, guardados, cargas ni Storage.**
- Las fotos eran ilustraciones de 2400 × 1600. Sirven para revisar recortes y jerarquía, pero no para evaluar fotos reales.
- No se revisaron todos los estados. Faltan, entre otros: fallas de red, cargas en curso, videos, hilos largos y resultados de acciones.
- Las revisiones automáticas de contraste omiten texto sobre fotos, degradados y fondos translúcidos. No se probó con lector de pantalla, con zoom al 200 % ni en dispositivos físicos.

### Capturas de referencia

| Archivo | Contenido, de izquierda a derecha |
|---|---|
| [publico-390.webp](capturas/publico-390.webp) | Home, `/autos`, detalle, acceso |
| [privado-390.webp](capturas/privado-390.webp) | Edición, vista previa, cola de staff, revisión |
| [publico-1440.webp](capturas/publico-1440.webp) | Home, detalle |
| [privado-1440.webp](capturas/privado-1440.webp) | Edición, revisión de staff |
| [estados-390.webp](capturas/estados-390.webp) | 404, categoría, galería, búsqueda sin resultados |

Muestran la parte superior de cada página, no la página completa.

## 3. Inventario

### 3.1 Rutas (App Router)

| Área | Rutas | Observaciones |
|---|---|---|
| Comprador | `/`, `/autos`, `/autos/[slug]`, `/u/[username]` | `[slug]` solo acepta un UUID |
| Taxonomía pública | `/categorias/[slug]`, `/marcas/[slug]` | No consultan datos: **siempre dicen que no hay publicaciones**. Ningún enlace interno lleva a ellas |
| Informativas | `/nosotros`, `/eventos`, `/terminos`, `/privacidad` | Eventos y legales son provisionales |
| Acceso | `/login`, `/registro`, `/recuperar-password`, `/actualizar-password`, `/auth/callback` | `/registro` no tiene enlaces de entrada |
| Vendedor | `/cuenta`, `/cuenta/anuncios`, `/nuevo`, `/[id]/editar`, `/[id]/vista-previa` | Las últimas tres están dentro de `/cuenta/anuncios` |
| Staff | `/staff`, `/staff/anuncios`, `/staff/anuncios/[id]`, `/staff/comentarios`, `/staff/usuarios`, `/staff/usuarios/[id]`, `/staff/taxonomia` | Taxonomía es provisional |

No existe ningún `loading.tsx`, `error.tsx`, `global-error.tsx` ni `not-found.tsx`. El 404 es el de Next.js, en inglés.

### 3.2 Componentes

| Grupo | Componentes |
|---|---|
| Estructura | `site-header`, `site-footer`, `user-menu`, `driven-wordmark`, `app-shell`, `empty-state` |
| Descubrimiento | `featured-listings`, `public-listing-grid`, `public-listing-card` |
| Detalle | `listing-photo-gallery`, `flaw-photo-link`, `rich-listing-sections`, `listing-comments` |
| Acceso y perfil | `auth-form`, `registration-form`, `complete-profile-form`, `username-field` |
| Vendedor | `create-listing-form`, `listing-form`, `rich-listing-form`, `listing-photo-uploader`, `listing-photo-manager`, `pending-photo-uploads`, `listing-submission-panel` |
| Staff | `claim-review-form`, `review-decision-form`, `listing-publication-controls` |
| Compartido | `submit-button` |

`components.json` está configurado para shadcn, pero no existe `src/components/ui`. Los iconos son de Lucide, aunque también se usan flechas de texto, `•••`, «IG» y «YT». En `public/` siguen cinco SVG de la plantilla de Next.js.

### 3.3 Duplicados e inconsistencias

- **Botones y campos:** sus clases se repiten por todo el código. `SubmitButton` solo cubre algunos formularios.
- **`Detail` y `Story`:** `Detail` tiene tres versiones (público, vista previa y staff) y `Story`, dos.
- **Galería:** un componente resuelve dos interfaces distintas. La variante privada no abre a pantalla completa.
- **Vista previa:** es otra página, con otro diseño. **No muestra la ficha enriquecida** ni los colores. No representa lo que verá el comprador.
- **Información repetida:** modificaciones, defectos, historial y servicios pueden aparecer como texto libre y también en la ficha enriquecida.
- **Búsqueda:** hay tres formularios. En el de home, marca y modelo son texto libre, pero `/autos` exige una coincidencia exacta (sin distinguir mayúsculas).
- **Marca:** conviven «driven-mx» y «drvn.mx» en títulos, textos y etiquetas accesibles.
- **Idioma:** hay títulos en inglés, como *Highlights*, *Equipment*, *Known flaws*, *Ownership*, *Documentation*, *Conversation* y *Seller notes*. También se muestran valores internos: `unknown`, `yes`, `refactura`, `in_review`.
- **Redes sociales:** los enlaces van a las páginas principales de Instagram, YouTube y X, no a cuentas de DRVN.

## 4. Tokens actuales

### Color

| Uso | Valores |
|---|---|
| Base clara | `--background #fafaf9`, `--foreground #1c1917`, `--accent #b0442f` |
| Base oscura | `ink #0c0e0d`, `charcoal #111312`, `raised #171918` |
| Texto y líneas oscuras | `paper #e7e5df`, `muted #989d97`, `line #303530` |
| Marca | `green #718573`, `orange #eb5a28` |

- `muted`, `line` y `orange` están definidos, pero no tienen uso directo. Los componentes usan clases como `bg-orange-600`, que **no es** `#eb5a28`.
- Solo tres colores están en `@theme`. El resto son clases de `zinc`, `stone`, `orange`, `emerald`, `amber`, `red` y `blue`, sin significado compartido.

### Las reglas globales anulan Tailwind

```css
* { border-color: #e7e5e4; }
a, button, input { outline-color: var(--accent); }
```

Tailwind 4 pone sus utilidades en capas. Las reglas **fuera de una capa tienen prioridad**, sin importar la especificidad. En el navegador, un elemento con `border-orange-500` se vio `rgb(231, 229, 228)`:

- La miniatura activa de la galería no se distingue por color.
- Los bordes de error, advertencia y éxito pierden su color.
- Los bordes translúcidos se ven casi blancos en el tema oscuro.
- El color de foco de las clases de enlaces, botones e inputs no se aplica. Se usa `#b0442f`, con un contraste de **3.43:1** sobre `ink`. Supera el mínimo de 3:1 para elementos gráficos, pero con poco margen.

**Solución propuesta (Fase 1):** mover estas reglas a `@layer base`. Cambiará bordes en toda la app, así que requiere comparar capturas antes y después.

### Tipografía, espaciado, radios y sombras

| Elemento | Estado |
|---|---|
| Fuentes | Geist y Geist Mono mediante `next/font/google`. Se sirven desde la app, pero **el build necesita descargarlas** |
| Tamaños | Escala de Tailwind más 8, 9, 10, 11, 15 y 16 px. Hay **31 usos directos de 8–16 px**; 10 px es el más común (15) |
| Pesos | `font-bold` en lo público y `font-black` en lo privado |
| Espaciado entre letras | Al menos 11 valores personalizados, de −0.055 a 0.25 em |
| Espaciado | Escala de Tailwind, sin reglas por sección. Contenedor `max-w-7xl` y margen lateral común de 20 px |
| Radios | `rounded-sm`, `md` y `full` en lo público; casi siempre esquinas rectas en lo privado |
| Sombras | Solo una, en el menú de usuario (`shadow-2xl`) |
| Movimiento | Transiciones de 160 a 700 ms, sin tokens ni versión reducida |

## 5. Problemas de UX por impacto

**P0:** bloquea una tarea principal. **P1:** afecta mucho la confianza o la conversión. **P2:** agrega fricción.

| # | Nivel | Problema | Evidencia | Propuesta |
|---|---|---|---|---|
| 1 | P0 | **No hay forma de contactar al vendedor** | El botón lleva a `/u/…`. En el perfil hay 0 formularios, botones, correos o teléfonos. Solo quedan los comentarios públicos | Definir el canal de contacto (BR-01). Mientras tanto, cambiar el botón a «Ver perfil del vendedor» |
| 2 | P0 | **No se puede llegar al registro** | 0 enlaces a `/registro` en la app; «Vende tu auto» lleva al acceso | Agregar «Crear cuenta» al acceso y conservar el destino (BR-02) |
| 3 | P0 | **La ficha enriquecida exige un formato técnico** | `fecha \| km \| descripción \| yes/no`, categorías en inglés y UUID de foto. Un `\|` dentro del texto descoloca los datos. Las categorías desconocidas se guardan como `other` | Editores por elemento y selector visual de fotos. Pueden enviar el formato actual al inicio; BR-04 lo haría más seguro |
| 4 | P1 | **Los datos pueden perderse al editar** | Hay dos formularios con guardados separados: guardar uno no guarda el otro. Si falla la ficha enriquecida, la página se recarga con los datos anteriores | Avisar sobre cambios sin guardar y mostrar el estado de cada sección. Conservar lo escrito requiere BR-04 |
| 5 | P1 | **Publicar es un proceso largo y sin guía** | La edición mide **11,052 px** en móvil con 9 fotos. El envío aparece antes que los datos. El porcentaje no considera fotos ni declaraciones, y no equivale a estar listo para revisión | Pasos con progreso, una tarea por pantalla y faltantes con enlace al campo |
| 6 | P1 | **La vista previa no es fiel** | Otro diseño, sin ficha enriquecida ni colores | Compartir la presentación del detalle público |
| 7 | P1 | **El precio y el contacto se pierden en móvil** | «Contactar» aparece a 1,592 px, casi dos pantallas abajo. El precio no permanece visible | Barra inferior con precio y contacto, respetando el área segura |
| 8 | P1 | **La interfaz tapa la foto principal** | El título, el precio y un degradado de hasta 92 % cubren el auto. En 1440 px, «MX-5» se parte en dos líneas | Foto limpia y datos debajo. Evitar cortes dentro de los modelos |
| 9 | P1 | **La información de confianza está dispersa** | Con los datos de prueba, los defectos aparecen a 2,273 px y la documentación a 2,856 px. No siempre se distingue entre declarado, revisado y no informado. «Comprobante disponible» puede sugerir un archivo revisado, pero solo es un booleano | Resumen de estado cerca del precio y etiquetas de origen: «Declarado por el propietario» (ver sección 8) |
| 10 | P1 | **El encabezado y los filtros empujan los autos** | En móvil, el encabezado mide 165 px. En `/autos`, la primera tarjeta empieza a **815 px** de 844 | Encabezado compacto, filtros en un panel inferior y chips activos |
| 11 | P1 | **No queda claro cuántas fotos hay ni cómo verlas** | Hay 9 fotos y se muestran 4. La portada se repite y no hay botón «Ver las 9». La portada no muestra que se puede abrir | Contador y botón sobre la portada; mosaico sin repetirla |
| 12 | P1 | **La conversación casi no da respuesta a las acciones** | Las acciones no devuelven errores. Los botones no muestran que están enviando. Eliminar no pide confirmación y responder usa un campo de una línea | Estados de envío y confirmación (UI). Éxito y error confiables (BR-03) |
| 13 | P1 | **La revisión de staff es lenta** | Mide 9,520 px en móvil. Las decisiones aparecen **antes** del contenido y no quedan a la vista. No hay comparación entre versiones. «Aprobar» y «Rechazar» no piden confirmación. Los datos muestran claves internas | Panel de decisión fijo, lista de revisión y etiquetas claras. La comparación requiere BR-05 |
| 14 | P2 | **El perfil muestra datos incorrectos o incompletos** | Como no recibe kilometraje, la tarjeta dice **«Km no indicados»** aunque el auto sí lo tenga. También faltan estado y versión | No mostrar datos que la consulta no incluye; completar los datos (BR-06) |
| 15 | P2 | **Hay páginas sin salida y estados genéricos** | Categorías y marcas siempre aparecen vacías. El 404 está en inglés y no hay pantallas de carga ni de error. Entrar a staff sin permiso redirige a la cuenta sin explicación | Redirigir o conectar taxonomías y diseñar los estados faltantes |

**Otros:** los hilos usan `•••` como texto visible; las denuncias muestran `spam · open`; la fecha de revisión termina en «p.m..»; «Destacados» y «Nuevas publicaciones» pueden repetir autos; los textos para vendedores mencionan Storage, Supabase y migraciones.

## 6. Accesibilidad

### Lo que ya funciona

- **Galería (probada con teclado):** Enter la abre, el foco pasa a «Cerrar», las flechas cambian la foto y Escape cierra y devuelve el foco. Shift+Tab desde el primer botón pasa al último, así que el foco no sale de la galería. «Ver foto» abrió la foto correcta (3 de 9).
- El menú de usuario admite flechas, Inicio, Fin y Escape.
- Los campos del anuncio tienen etiqueta y el orden de las fotos se puede cambiar con botones.
- Con los datos de prueba, ninguna pantalla se desbordó horizontalmente en los dos anchos.

### Deuda

| Prioridad | Hallazgo | Detalle |
|---|---|---|
| Alta | Contraste insuficiente | `zinc-600`: **2.51:1**. `zinc-500`: de **3.66 a 4.01:1**. Botones naranjas: **3.58:1** en «Vende tu auto» y **2.84:1** en «Aplicar filtros». Todos necesitan 4.5:1. «Anterior» mide 1.85:1 cuando está desactivado; WCAG no exige contraste en ese caso, pero cuesta leerlo |
| Alta | Texto muy pequeño | En home hay 55 elementos de texto menores de 12 px; en `/autos`, 49. No es por sí solo un incumplimiento AA, pero agrava el contraste |
| Alta | Controles pequeños | En el detalle con sesión, 51 de 57 miden menos de 44 px en alguna dimensión y 26 menos de 24 px. La meta móvil será 44 px. WCAG 2.2 AA pide 24 px **con excepciones**, por ejemplo por separación o enlaces dentro de texto; hay que revisarlos uno por uno |
| Alta | Errores no vinculados a su campo | `ListingForm` usa `aria-invalid`, pero no conecta el mensaje con `aria-describedby`. Tampoco lleva el foco al primer error |
| Media | Galería sin anuncio del cambio de foto | El contador no usa `aria-live`, la miniatura activa no usa `aria-current` y el fondo no queda inerte |
| Media | `alt` genéricos | «Fotografía 1 del vehículo» no menciona el auto. Las miniaturas decorativas con `alt=""` son correctas |
| Media | Campo de búsqueda sin foco visible | El buscador del encabezado usa `outline-none` y no ofrece otro indicador |
| Media | Movimiento | No se usa `prefers-reduced-motion`. Con esa preferencia activa, la imagen de la tarjeta conserva una transición de 0.5 s |
| Media | Navegación | No hay enlace para saltar al contenido. `AppShell` no marca la página actual ni da nombre accesible a su navegación |
| Media | Carrusel destacado | El cambio de auto no se anuncia a lectores de pantalla |
| Baja | Menú de usuario | Al usar `role="menu"`, debe cumplir todo ese patrón de teclado. Para una lista de enlaces, suele bastar un botón desplegable |

## 7. Rendimiento

| Tema | Hallazgo | Propuesta |
|---|---|---|
| **Fotos sin optimizar** | Las tarjetas y el destacado usan `next/image` con `unoptimized`; la galería usa `<img>`. Con los datos de prueba, una tarjeta de 348 px descargó una imagen de **2400 px** y sin `srcset` | Usar variantes con tamaños definidos |
| **URLs firmadas** | Duran 10 o 15 min en lo público. Una URL nueva en cada visita reduce el uso de caché. Agregar el dominio a `remotePatterns` no basta: el optimizador usa la URL completa como clave y podría conservar una foto después de pausar el anuncio | Definir con Codex variantes, caché y revocación (BR-07) **antes** de quitar `unoptimized` |
| **Catálogo** | Se piden hasta **240 anuncios** con todas sus fotos y se firman todas. Después se filtra en memoria, incluso para mostrar 12. Los anuncios que exceden el límite no aparecen | Filtrar y paginar en la base y firmar solo las portadas visibles (BR-08) |
| **Perfil** | Para mostrar la portada, consulta y firma todas las fotos de cada anuncio | Incluir solo la portada (BR-06) |
| **Galería** | La portada no tiene prioridad de carga y se repite en el mosaico. Las imágenes no usan `loading="lazy"` | Priorizar la portada y diferir el resto |
| **Páginas dinámicas** | El layout consulta la sesión y Next.js marca **todas** las rutas como dinámicas, incluso las legales | Evaluarlo con Codex. No mover la sesión al cliente sin revisar seguridad y parpadeos |
| **Logo** | El PNG pesa 150 KB antes de optimizarse | Usar SVG, si existe el original |

**LCP y CLS:** hubo una sola medición local por pantalla, sin simular red ni CPU y con fotos generadas al momento. El LCP móvil dio 4.0 s en home, 1.6 s en `/autos` y 0.8 s en el detalle. **Estos números no sirven como línea base ni para comparar páginas.** El CLS fue 0 en esas tres pantallas, pero llegó a **0.137** en la página 2 de `/autos` (móvil), por encima de 0.1. Hay que repetir la medición para encontrar la causa. En la Fase 2 se medirá con fotos reales, red y CPU simuladas y varias repeticiones.

## 8. Documentos y comprobantes privados (sin UI)

> **En pausa (2026-11-30).** No forman parte del lanzamiento. BR-09 y las fases 4C y 5B esperan una definición legal. Mientras tanto, no se mostrará ninguna interfaz para cargar documentos. Las secciones 8.3 a 8.5 quedan como referencia.

### 8.1 Qué existe

- Un bucket privado, `listing-documents`, que admite PDF, JPEG y PNG de hasta 20 MiB.
- La política de carga usa `rich_listing_is_editable` para limitarla a anuncios editables. El dueño y staff pueden leer.
- `listing_documentation` guarda declaraciones del vendedor, no archivos.
- `document_available` es un booleano del servicio. **No confirma que exista un archivo ni que alguien lo revisó.**

Faltan los metadatos, el vínculo con servicios, la validación del contenido, las políticas para reemplazar o borrar, la limpieza, la auditoría y la retención. **La UI no debe subir archivos directamente al bucket mientras falte este flujo**, porque podrían quedar sin vínculo, revisión o limpieza.

### 8.2 Riesgo actual

La ficha pública dice «Comprobante disponible» cuando el vendedor escribe `yes`. El comprador puede entender que DRVN lo tiene o lo revisó.

**Aprobado para la Fase 1.5, sin backend:** «Comprobante disponible» cambia a «El propietario declara tener comprobante». «Servicios documentados» cambia a «Historial completo, según el propietario».

### 8.3 Interfaz propuesta

**Vendedor: «Documentos privados», un paso del editor**

- **Aviso visible antes de subir:** «Solo tú y el equipo de revisión de DRVN pueden ver estos archivos. No aparecen en tu anuncio». Debe coincidir con la política final de acceso y retención.
- **Dos grupos:** documentos del auto (factura, refactura, pedimento) y comprobantes de servicio.
- **Vínculo con servicios:** cada servicio tendría «Agregar comprobante». Hay que decidir si un archivo, como una factura con varios trabajos, puede vincularse a varios servicios. También se podría elegir un archivo ya cargado.
- **Cada archivo muestra:** tipo, nombre, tamaño, fecha, servicios vinculados y estado. Las acciones son ver, reemplazar, cambiar vínculos y eliminar, según los permisos.
- **Eliminar:** la confirmación indica qué servicios se verán afectados. El borrado debe poder reintentarse.
- **En móvil:** permite tomar una foto o elegir un archivo, muestra el progreso por archivo y permite reintentar. Sugiere tapar datos que no hagan falta.
- **Después del envío:** la lista queda en modo de lectura, con una explicación.

**Staff: panel «Documentos» en la revisión**

- Lista de archivos junto a la declaración o el servicio correspondiente, para compararlos.
- Visor para PDF e imágenes con zoom, rotación y navegación con teclado. La URL firmada, de corta duración, se pide **al abrir** el archivo, no al cargar la lista.
- Resultado por archivo: «Coincide con lo declarado», «Necesita aclaración», «Ilegible» o «No corresponde». El motivo es obligatorio salvo en el primer caso, y el mensaje al vendedor se separa de la nota interna.
- Historial de quién abrió y revisó cada archivo, con fecha. Si se reemplaza, la revisión anterior no se aplica al nuevo.
- Los documentos pendientes se indican junto a la decisión. Producto y legal deben definir si bloquean la aprobación.
- El panel no llama «auténtico» a un documento: esta revisión no puede acreditarlo.

**Comprador**

- Nunca ve archivos, nombres, miniaturas, rutas ni URLs.
- Solo ve declaraciones del vendedor. «Comprobante revisado por DRVN» solo aparecería si producto y legal aprueban el texto y su alcance, y la proyección pública incluye un dato específico. No debe depender de `document_available`.

### 8.4 Estados

| Estado | Vendedor | Staff |
|---|---|---|
| Vacío | Explica para qué sirve y que es opcional, si así se define | «No se adjuntaron documentos» |
| Subiendo | Progreso y opción de cancelar | No visible |
| Validando o en cuarentena | «Estamos revisando el archivo»; no se puede abrir | Sin vista previa |
| Rechazado por validación | Motivo y opción de reemplazar | Sin acceso al archivo |
| Listo para revisión | «Pendiente de revisión» | En la lista de pendientes |
| Necesita aclaración | Mensaje y acción solicitada | Motivo e historial |
| Revisado | Fecha y alcance de la revisión | Resultado, autor e historial |
| Error al eliminar | «No pudimos terminar de eliminarlo» y reintentar | Pendiente de limpieza, sin vista previa |
| Enlace vencido | Pedir otro sin perder el lugar | Igual |
| Sin permiso | Mensaje genérico, sin confirmar que el archivo existe | Igual |

### 8.5 Orden de trabajo

1. Producto y legal definen finalidad, datos permitidos, retención, aviso de privacidad y texto público.
2. Codex implementa BR-09 y lo prueba con varios usuarios.
3. Diseño implementa la interfaz del vendedor y después la de staff, con las primitivas compartidas.
4. El distintivo público se evalúa por separado.

## 9. Riesgos por acoplamiento con el backend

| Área | Riesgo | Motivo | Cómo trabajar |
|---|---|---|---|
| Tokens y estilos globales | Medio | No hay acoplamiento de datos, pero corregir los bordes afecta toda la app | Commit separado y capturas comparativas |
| Home y tarjeta | Bajo–medio | Las E2E usan `data-listing-id`, `data-public-listing-grid`, posiciones y columnas | Mantener los atributos y `PublicListingSummary` |
| `/autos` | Medio | Las consultas usan la URL; las E2E usan «Texto libre» y «Aplicar filtros» | Mantener `q`, `marca`, `modelo`, `orden` y `pagina` |
| Detalle | Medio–alto | La página combina cuatro fuentes de datos con la presentación | Extraer solo la presentación y dejar consultas y `notFound` igual |
| Galería | Medio | La comparten vendedor, staff y público. Depende de URLs firmadas y `drvn:open-photo` | Separar variantes y conservar el evento, el foco y las etiquetas usadas en E2E |
| Conversación | Alto | Hay cinco acciones de escritura que no devuelven resultado. Los permisos llegan en `can_edit` y `can_delete` | Cambiar solo la presentación; no inferir permisos ni mostrar éxito sin BR-03 |
| Formulario básico | Alto | Los nombres de campos y los errores dependen de la acción. Un guardado parcial podría borrar los campos omitidos | Enviar **siempre** el formulario completo, aunque solo se vea un paso, hasta acordar guardado parcial |
| Ficha enriquecida | Muy alto | El RPC **reemplaza todas las secciones** y el formato actual depende del orden | No guardar secciones por separado. Probar ida y vuelta de los datos, incluidos `\|` y saltos de línea |
| Fotos | Muy alto | Reserva, carga firmada, validación, limpieza y bloqueo por operaciones pendientes | No cambiar el orden del flujo; modificar solo la presentación |
| Envío a revisión | Alto | Depende de códigos de validación y cuatro declaraciones con valor legal | No cambiar los nombres, los textos legales ni la versión sin aprobación |
| Decisiones de staff | Muy alto | Hay bloqueos, asignación y auditoría | Mantener las acciones, sus valores y mensajes |
| Acceso | Alto | `next`, las redirecciones y la sesión son sensibles | Cambiar solo la presentación; `next` en registro requiere BR-02 |
| Documentos | Bloqueado | El flujo de datos no está completo | Esperar BR-09 |
| Spots | Bloqueado | El backend está en desarrollo | Diseñar a partir de un contrato acordado (BR-10), no de tablas |

**Pruebas E2E:** muchas buscan textos exactos, por ejemplo «Equipment, modificaciones y flaws». Traducirlos es necesario, pero la prueba se actualizará en el mismo commit. Otra prueba busca un encabezado «404», así que la página nueva debe incluirlo. El logo debe conservar o actualizar junto con sus pruebas el nombre accesible `driven-mx` y la ruta `drvn-mx-logo`.

## 10. Roadmap propuesto

**Esfuerzo relativo:** S = 1, M = 2, L = 3, XL = 5. No son días. Cada fase incluye accesibilidad, estados, pruebas y capturas.

| Fase | Alcance | Esfuerzo | Depende de |
|---|---|---|---|
| **1. Sistema de diseño** | Corrección de capas CSS, tokens, fuentes en el repo, primitivas, estados y `/dev/ui` inaccesible en producción | L (3) | Dirección aprobada |
| **1.5. Correcciones rápidas** | Enlace a registro, texto honesto del botón de contacto y de las declaraciones, redes sociales, idioma, marca y contraste | S (1) | Decisiones de contacto, marca y redes. Los cambios de texto no dependen del backend |
| **2A. Descubrimiento** | Encabezado móvil, home, `/autos`, filtros, tarjeta y perfil | L (3) | Fase 1; BR-06 y BR-08 para completarla |
| **2B. Detalle** | Galería, precio y contacto fijos, resumen de confianza, historia y defectos | L (3) | Fase 1; BR-01 para contacto y BR-07 para imágenes |
| **3. Conversación** | Hilos, formularios, confirmaciones, denuncias y moderación | M (2) | BR-03 para mostrar resultados |
| **4A. Publicación** | Registro y bienvenida, pasos, fotos y progreso | XL (5) | Fase 1; BR-02 para conservar el destino |
| **4B. Ficha y vista previa** | Editores por elemento y vista previa basada en el detalle público | L (3) | Fase 2B; BR-04 recomendado |
| **4C. Documentos del vendedor (en pausa)** | Carga, vínculos y gestión de archivos | L (3) | Definición legal y **BR-09** |
| **5A. Revisión de staff** | Cola, panel fijo, lista de revisión, atajos y moderación | L (3) | Fase 1; BR-05 para comparar versiones |
| **5B. Documentos de staff (en pausa)** | Visor, resultados e historial | M (2) | 4C y BR-09 |
| **6. Sitio público** | Nosotros, Eventos, legales, 404, errores, metadatos e imágenes OG | M (2) | Textos legales aprobados; BR-11 para imágenes OG |
| **7A. Spots públicos** | `/comunidad`, `/spots` y `/spots/[slug]` | L (3) | Fases 1 y 2; BR-10 |
| **7B. Spots de la cuenta** | `/cuenta/spots`, `/nuevo`, `/[id]/editar` y favoritos | L (3) | Fase 4A; BR-10 |
| **7C. Spots en staff** | `/staff/spots` y `/staff/spots/[id]`, revisión y denuncias | M (2) | Fase 5A; BR-10 |

**Orden aprobado (2026-11-30):** 1 → 1.5 → 2B → 2A → 4A → 4B → 3 → 5A → 6. El detalle va primero porque quien llega desde redes suele entrar directo a un auto. Las fases 4C y 5B están en pausa y no forman parte del lanzamiento. La Fase 7 empieza cuando el contrato de BR-10 sea estable y ya existan los patrones que necesita.

### Las pantallas de Spots usarán el sistema nuevo

| Pantalla | Patrones compartidos | Elementos propios |
|---|---|---|
| `/comunidad` | Portada editorial y tarjetas | Novedades editoriales y spots recientes. Falta definir de dónde salen las novedades |
| `/spots` | Filtros en panel inferior, chips, cuadrícula y estados vacíos | Ciudad y categoría. La lista funciona sin mapa |
| `/spots/[slug]` | Galería, encabezado y panel de acciones | Dirección pública, horario, normas, favorito y denuncia |
| `/cuenta/spots` | Lista, estados y editor por pasos | Aviso para no publicar domicilios particulares. Un cambio pendiente se muestra junto a la versión publicada |
| `/cuenta/spots/nuevo` y `/[id]/editar` | Pasos, fotos y progreso | Ubicación pública y derechos de las fotos |
| `/staff/spots` y `/[id]` | Cola, panel de decisión e historial | Revisar acceso público, derechos de fotos y datos personales. Comparar la versión publicada con la propuesta |

Las primitivas de la Fase 1 no deben depender de anuncios: `MediaGallery`, `FilterSheet`, `StatusBadge`, `ReviewPanel` y `Stepper` recibirán datos y acciones por props. El MVP de Spots no incluye chat, check-ins ni ubicación en tiempo real. Un mapa requeriría otra decisión sobre proveedor, privacidad, costo y rendimiento.

## 11. Verificación

| Revisión | Resultado |
|---|---|
| `npm run build` | Pasa. **Usó la red para las fuentes o la caché disponible**; no se probó sin conexión |
| `npm run typecheck` | Pasa |
| `npm run lint` | Pasa |
| `npm test` | 19 de 19 |
| E2E | **No se corrieron:** crean y borran datos. Codex reportó 21 de 21 en la misma base |
| Pruebas DB | No se corrieron; corresponden a Codex |

Las solicitudes de datos y backend están en [backend-requests.md](backend-requests.md). La dirección visual vigente es [Cromo](02-direccion-cromo.md), y los detalles de implementación están en [03-cromo-implementacion.md](03-cromo-implementacion.md). Las direcciones anteriores están en [01-direccion.md](01-direccion.md).
