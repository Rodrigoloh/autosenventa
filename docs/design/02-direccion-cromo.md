# Dirección visual aprobada: «Cromo»

- **Fecha:** 2026-11-30
- **Actualización:** se ajustaron las proporciones de las fotos y la ficha, y se quitó el número de anuncio. Si una maqueta muestra otra cosa, **manda este documento**.
- **Estado:** aprobada por Rodrigo. Reemplaza a la dirección A («Archivo vivo») de [01-direccion.md](01-direccion.md).
- **Referencias visuales:** `docs/design/cromo/Cafe-Inicio.dc.html` (inicio, escritorio) y `docs/design/cromo/Cafe-Detalle.dc.html` (detalle, móvil). Son maquetas de un editor de diseño, no código para copiar: el formato `{{accent}}`, `<x-dc>` y `<sc-*>` es de esa herramienta. Úsalas como referencia de proporciones, jerarquía, espaciado y copy. Las fotos son marcadores y los autos son ficticios.

## Concepto

Oscuro, cálido y elegante, con la soltura del sur de California. Es elegante sin parecer concurso de elegancia y deportivo sin ser de carreras. La referencia es un Mercedes de los 80 bien cuidado en un car meet temprano: cromo, pintura champagne, interior palomino y buena luz.

**Lo que NO es:** racing, pit lane, franjas, tipografía extendida agresiva, neón, ni «lujo» dorado. El copy tampoco menciona café ni el domingo: esa fue solo la referencia de ambiente.

## Paleta

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `noche` | `#12110F` | Fondo de toda la app | — |
| `carbon` | `#1C1A17` | Superficies elevadas: tarjetas, paneles, campos | — |
| `grafito` | `#24221E` | Marcadores de foto, superficies secundarias | — |
| `linea` | `#2A2824` | Divisores finos | — |
| `linea-fuerte` | `#3A3732` | Bordes de campos y botones secundarios | — |
| `punteado` | `#4A4640` | Líneas punteadas de listas y fichas | — |
| `hueso` | `#ECE6DA` | Texto principal, botones primarios (con texto `noche`) | ~15:1 sobre `noche` |
| `arena` | `#B8B0A3` | Texto secundario | ~8.7:1 sobre `noche` |
| `tabaco` | `#8C857A` | Etiquetas y metadatos | ~5.2:1 sobre `noche` |
| `acento` | `#EC8340` (naranja, V5) | Uso mínimo: ver abajo; único acento del sitio | ~7.1:1 sobre `noche`; texto `noche` sobre acento ~7.1:1 |

Acentos alternativos ya validados en la maqueta: salvia `#9CB89A` y arena dorada `#D4B483`. Deja el acento como **un solo token** para poder cambiarlo.

**El acento se usa poco:** la palabra en itálica del título principal, la etiqueta «En portada», el punto de estado de defectos, el último evento de la bitácora, subrayados de enlaces de lectura y un CTA secundario. **El botón primario es `hueso` con texto `noche`**, no el acento.

Toda la app es oscura, incluidas cuenta y staff. Para formularios largos usa `carbon` como fondo de campo, bordes `linea-fuerte` y texto mínimo de 16 px. Si en la revisión de staff la lectura cansa, propón una variante, pero no la implementes sin aprobación.

## Tipografía

| Rol | Fuente | Uso |
|---|---|---|
| Títulos y texto | **Inter Tight** 300/400/500/600 | Títulos grandes en peso **300** con tracking negativo (−0.035 a −0.05 em). Texto en 400 |
| Acento editorial | **Instrument Serif itálica** | Solo palabras o frases cortas: año y color del auto, segunda mitad de un título, citas del dueño. Nunca párrafos ni interfaz |
| Datos y etiquetas | **DM Mono** 400/500, mayúsculas, tracking 0.1 em | Ubicación, kilometraje, metadatos y valores cortos de la ficha |

- Precios: Inter Tight 300 con `tabular-nums`, grandes.
- Escala orientativa: escritorio 92 (hero) · 56 · 48 · 40 · 26 · 22 · 17; móvil 64 (modelo) · 36 (precio) · 30 (secciones) · 26 · 19 · 16. Etiquetas mono de 10–12 px; 10 px solo para metadatos en mayúscula, nunca para información crítica.
- Las tres fuentes tienen licencia OFL. Descárgalas como WOFF2 al repo y cárgalas con `next/font/local`, quitando Geist y la dependencia de red en el build.

## Formas y patrones

- **Radios:** 10 px en fotos y tarjetas, 14 px en paneles grandes, pastilla completa (`9999px`) en botones, buscador y contadores.
- **Fotos:** limpias, sin texto encima; solo controles pequeños con fondo propio (contador «1 / 12», «Ver galería»). Tarjetas de catálogo, home y perfil en **4:3**. El **4:5** es solo para espacios editoriales («En portada»), con el encuadre de BR-12. Portada ancha del home en 21:9. Detalle móvil: **4:3 si la portada es horizontal** y ~440 px de alto si es vertical.
- **Logo (final):** placa con «DR/VN» y dos remaches, en vectores de relleno (no depende de ninguna fuente). Archivos en `docs/design/logo/final/`; en el código, `DrvnIcon`, `DrvnWordmark` y `DrvnLockup` (`src/components/patterns/drvn-logo.tsx`), SVG en línea con `fill="currentColor"`.
  - **Uso:** `hueso` sobre `noche`. Nunca en acento ni sobre fotos. Escritorio: el lockup a 40 px de alto en encabezado y footer. Móvil: la placa a 34 px en el encabezado. El enlace se llama «DRVN».
  - **Tamaño mínimo:** placa 24 px; lockup 32 px de alto; logotipo solo, 12 px de alto. Por debajo de 24 px se usa el favicon.
  - **Área de respeto:** el diámetro de un remache alrededor del logo, unos 9 a escala 116 de la placa (≈ 3 px a 40 px). Ningún texto, borde ni control entra en esa zona.
  - **Favicon:** `drvn-placa-solida.svg`. Placa `noche` con las letras caladas en hueso `#EDE6DA`, en `favicon.ico` (16, 32 y 48) y `apple-icon.png`. `icon.svg` se adapta al tema: así en tema claro e invertida (placa hueso, letras noche) en oscuro. Las versiones de línea (`drvn-placa-favicon*.svg`) quedan solo como respaldo. Apple: la placa llena el cuadro de 180 px, sin margen.
  - **Imagen para compartir:** `opengraph-image.png`, 1200 × 630, fondo `noche` con el lockup en hueso centrado, de unos 520 px de ancho, sin más texto.
- **Lista de inventario:** nombre + nota en serif itálica + línea punteada + precio. Es el patrón firma de la marca: «todo a la vista, con precio».
- **Ficha técnica:** el mismo patrón de línea punteada. Los valores de hasta 14 caracteres van en DM Mono mayúscula; los más largos, en Inter Tight con tamaño y caja normales. Solo se muestran las filas con dato. Si no hay ninguno: «El propietario aún no completa la ficha.»
- **«Lo que cuenta el vendedor»** (después de la historia): tres renglones fijos, Mantenimiento, Detalles a considerar y Documentos. A la derecha, el estado en DM Mono: «Incluido» o «Declarados» en hueso con una marca pequeña naranja; «Sin detalle» o «Sin información» en `tabaco`. Debajo de la etiqueta, un resumen corto de lo declarado. Mantenimiento se marca con cualquier dato: nivel de historial, registros o texto libre.
- **Bitácora:** línea vertical fina, puntos `hueso`, el evento más reciente en acento, fecha y km en mono. Muestra los huecos («Sin información de… a…»), sin interpolar.
- **Barra fija móvil:** fondo `noche` opaco, precio a la izquierda, botón `hueso` a la derecha. Respeta el área segura.
- **Movimiento:** sutil (opacidad y subrayados, 150–250 ms) y desactivado con `prefers-reduced-motion`.

## Tono del copy

Sobrio, conocedor y relajado. Habla como alguien que sabe de autos y no necesita presumirlo. Muestra detalles reales del dueño (por ejemplo, «Conserva el radio Becker original», o «Grieta en el tablero, típica del modelo»). Sigue en pie todo lo acordado en la auditoría: «Declarado por el propietario», sin «impecable» ni «joya única», y nada de mencionar café, domingo ni carreras.

Frases de referencia: «Autos con historia *bien contada.*» · «Recién estacionados» · «Todo a la vista, *con precio.*» · «Antes de ir a verlo» · «Lo que debes saber» · «Hecho en México, por y para entusiastas.»

## Lo que se mantiene de la auditoría

Todo lo no visual sigue igual: los problemas P0–P2, las solicitudes al backend (BR-xx), el roadmap y el orden de fases, accesibilidad AA, controles de 44 px, estados completos y la regla de no inventar datos.
