# Web móvil: dirección aprobada

- **Fecha:** 2026-12-03
- **Estado:** aprobada por Rodrigo. Extiende Cromo ([02-direccion-cromo.md](02-direccion-cromo.md)); donde haya conflicto, manda este documento para móvil.
- **Referencias** (maquetas, no código): `docs/design/movil/Movil-Inicio-v5.dc.html` (inicio y color; reemplaza el sistema de tintes de V3), `Movil-Busqueda.dc.html` y `Movil-Explorar.dc.html`.

## Principios

- **Se siente como app nativa.** Todo al alcance del pulgar, hojas que suben desde abajo y transiciones suaves.
- **Menos contenido, más detalle.** El home tiene solo tres secciones; lo demás vive en Explorar.
- **Cada sección es un «nivel».** Cambia solo la luminosidad del fondo, en la misma temperatura cálida, con un único acento naranja. El paso de una a otra es un degradado de 160 px, nunca un corte.

## Niveles de sección (home), V5

| Sección | Fondo | Antetítulo |
|---|---|---|
| Auto de la semana | `#12110F` | «01 · Auto de la semana» |
| Destacados | `#171512` | «02 · Selección» |
| Explorar | `#1B1916` | «03 · Inventario» |

- **Un solo acento: naranja `#EC8340`** (token `acento`). No hay verde ni cobalto.
- Cada sección lleva un antetítulo en DM Mono, en naranja, con una raya fina delante (utilidad `antetitulo`).
- Los fondos son tokens (`nivel-semana`, `nivel-seleccion`, `nivel-inventario`), y la sección declara `data-nivel`. Transiciones de 160 px.
- Tarjetas, filas y pestañas sobre `#1F1D1A` (`tarjeta`), sin bordes de color ni brillos: solo contorno neutro `rgba(236,230,218,0.07)` y sombra neutra en la tarjeta activa.
- Pestaña activa en hueso con texto noche. Pastillas solo con contorno neutro.
- Texto sobre el naranja en noche. Contraste AA verificado en las pruebas de tokens.
- En escritorio, mismo concepto pero más sutil (decisión en la 2A).

## Encabezado

- **Fijo arriba**, en gris oscuro neutro: vidrio `rgba(17,17,17,0.72)`, blur de 18 px y una línea inferior de 1 px. **No cambia de color por sección.**
- Placa P6 a 34 px y una sola pastilla de búsqueda («Buscar un auto»). El menú desaparece del encabezado y pasa a la barra inferior.

## Barra inferior

- Flotante y centrada, de 60 px de alto, en pastilla de vidrio con sombra.
- Íconos sin texto (con `aria-label`): Inicio · Explorar · **+ Vender** (botón circular) · Guardados · Cuenta.
- **No cambia de color:** vidrio fijo `rgba(28,26,23,0.78)` con blur. Solo se mueve el indicador del destino activo, una raya de 14 × 2 en naranja.
- El botón **+** va relleno de naranja con el ícono en noche.
- Respeta `safe-area-inset-bottom`. El contenido deja espacio para que la barra no tape nada.
- Solo en móvil (por debajo de 1024 px). En escritorio se mantiene el encabezado actual.

## Home

1. **Auto de la semana:** carrusel a sangre con las fotos del anuncio (scroll-snap), de orilla a orilla, que se funde con el fondo en un degradado. Contador «3 / 9» en DM Mono. Avanza solo cada 5 s deslizando en 400 ms; se pausa al tocarlo o arrastrarlo y reanuda 5 s después de soltarlo; no avanza fuera de pantalla, con la pestaña oculta ni con movimiento reducido; de la última vuelve a la primera. Debajo, marca pequeña, modelo enorme en Inter Tight 200, precio, «año · ciudad» en mono, una línea fina y la cita del dueño en itálica con flecha (BR-14; si no hay cita, se omite).
2. **Destacados:** carrusel con scroll-snap. La tarjeta activa (~300 px) va elevada con sombra neutra y contorno al 7 %. Lleva guardar, chips con contorno neutro (km, ciudad), precio y año/color en itálica. La siguiente se asoma al 92 % de escala y atenuada al 45 %. Contador «01 / 06» y barra de progreso.
3. **Explorar:** selector Estilo · Presupuesto · Época y filas-tarjeta con miniatura, nombre en tipo ligero grande y conteo. Botón «Ver todo el inventario».

## Búsqueda

- Al tocar la pastilla se abre una hoja a pantalla completa con el campo enfocado.
- Resultados mientras se escribe: miniatura, nombre, año en itálica, ciudad y km en mono, precio, y el botón «Ver los N autos».
- Búsquedas recientes y marcas populares con su conteo.
- **Búsqueda inteligente:** el texto se convierte en chips («Entendimos: Mazda MX-5 · Manual · Hasta $300 mil»). Fase 1 en el cliente, con reglas simples (marcas y modelos conocidos, «manual» o «automático», «menos de N mil»). Si no se entiende nada, búsqueda de texto normal.

## Explorar y catálogo

- Cambio de vista entre lista (una tarjeta 4:3 por fila) y cuadrícula de 2 columnas. Chips de filtros activos que se quitan con un toque.
- **Filtros en hoja inferior** que se puede arrastrar para cerrar: precio con doble control, transmisión en un selector de tres opciones, estilo, época, ubicación por radio, «Limpiar» y «Ver N autos» con conteo en vivo.

## Guardados (desde ya)

- El ícono de guardar va en cada tarjeta y en el detalle. Requiere sesión; sin sesión, se abre el ingreso y al volver se completa la acción.
- La sección «Guardados» se abre desde la barra inferior. Depende del backend nuevo (BR-16).

## Movimiento (usar los skills de Emil Kowalski)

- Transición de la tarjeta al detalle con View Transitions: la foto se expande hasta la portada.
- Hojas inferiores con resorte y arrastre (skill `gestures`), y ajustes de sensación nativa (`mobile-native`).
- Indicador de la barra y carrusel coordinados (`choreograph`) y probados con datos extremos (`break-ui`).
- Todo se desactiva con `prefers-reduced-motion`.

## Detalle

La portada es un carrusel deslizable con scroll-snap y contador «1 / 9», sin avance automático. Tocar cualquier foto abre la galería en esa foto.

## Fondo

El body va en noche en todo el sitio. Las páginas claras (acceso, registro, cuenta, staff, marcas y categorías) pintan su fondo en su contenedor con `.pagina-clara`.

## Escritorio

- **Hero (formato Cafe-Inicio):** foto grande y dos pequeñas apiladas del mismo anuncio, con la franja de datos debajo: antetítulo naranja «Auto de la semana» o «Premium» en gris, marca y modelo con el año en serif, precio, ciudad y «Ver el anuncio». Cabe con el header y el arranque de la siguiente sección en 900 px de alto. Fundido de 500 ms cada 6 s; anterior, siguiente, flechas del teclado, «1 / 5» y botón de pausa visible. Con movimiento reducido sigue avanzando (es solo un fundido de opacidad) y la pausa es el control. Se pausa con hover o foco, fuera de pantalla y con la pestaña oculta.
- **Destacados:** una sola fila con scroll-snap, hasta 6, sin repetir los 5 del hero; asoma la cuarta tarjeta. Las flechas aparecen al pasar el cursor y se desactivan en los extremos.
- **03 · Inventario:** título y pestañas en una línea; debajo, cuadrícula de 4 columnas de tarjetas-categoría (foto de un auto real de la categoría, nombre y conteo BR-17 en DM Mono) y «Ver todo el inventario». El buscador actual se queda.
- **Espaciado:** 64 px entre niveles.
- **Header:** sticky también en escritorio. La protección contra el desborde horizontal (`overflow-x: clip`) va en el contenedor de contenido del layout, no en un ancestro del header.
- **Selección:** `src/lib/home-picks.ts` define `getWeeklyPick()`, `getPremiumPicks()` y `getFeatured(exclude)`. Hoy los arma un adaptador simulado; Codex hará la selección real. En móvil el carrusel de Destacados empieza con los 4 premium.
