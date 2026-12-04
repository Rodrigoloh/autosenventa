# Web móvil: dirección aprobada

- **Fecha:** 2026-12-03
- **Estado:** aprobada por Rodrigo. Extiende Cromo ([02-direccion-cromo.md](02-direccion-cromo.md)); donde haya conflicto, manda este documento para móvil.
- **Referencias** (maquetas, no código): `docs/design/movil/Movil-Inicio-v3.dc.html` (inicio, prototipo con scroll), `Movil-Busqueda.dc.html` y `Movil-Explorar.dc.html`.

## Principios

- **Se siente como app nativa.** Todo al alcance del pulgar, hojas que suben desde abajo y transiciones suaves.
- **Menos contenido, más detalle.** El home tiene solo tres secciones; lo demás vive en Explorar.
- **Cada sección es un «nivel».** Tiene su propio gris de fondo y su propio acento. El paso de una a otra es un degradado de unos 90 px, nunca un corte.

## Niveles de sección (home)

| Sección | Fondo | Acento | Uso del acento |
|---|---|---|---|
| Auto de la semana | `#12110F` | naranja `#E2793F` | Etiqueta «Auto de la semana», flecha de la cita |
| Destacados | `#1A1C1E` | verde `#5CC48F` | Contador, barra de progreso, etiqueta «Destacado», filo de la tarjeta activa |
| Explorar | `#13161C` | cobalto `#5B8CFF` | Pestaña activa, fila seleccionada, botón «Ver todo el inventario» |

- Los acentos se definen como tokens por sección (`--section-accent`, `--section-bg`), no como colores sueltos.
- El texto sobre un acento va en casi negro. Verifica el contraste AA de cada par.
- En escritorio, mismo concepto pero más sutil (decisión en la 2A).

## Encabezado

- **Fijo arriba**, en gris oscuro neutro: vidrio `rgba(17,17,17,0.72)`, blur de 18 px y una línea inferior de 1 px. **No cambia de color por sección.**
- Placa P6 a 34 px y una sola pastilla de búsqueda («Buscar un auto»). El menú desaparece del encabezado y pasa a la barra inferior.

## Barra inferior

- Flotante y centrada, de 60 px de alto, en pastilla de vidrio con sombra.
- Íconos sin texto (con `aria-label`): Inicio · Explorar · **+ Vender** (botón circular) · Guardados · Cuenta.
- **Cambia con la sección visible:** el vidrio toma el tinte de la sección, y el «+» y el punto bajo el ícono activo toman su acento. Transición de 300 ms; sin animación con `prefers-reduced-motion`.
- Respeta `safe-area-inset-bottom`. El contenido deja espacio para que la barra no tape nada.
- Solo en móvil (por debajo de 1024 px). En escritorio se mantiene el encabezado actual.

## Home

1. **Auto de la semana:** foto a sangre, de orilla a orilla, que se funde con el fondo en un degradado. Debajo, marca pequeña, modelo enorme en Inter Tight 200, precio, «año · ciudad» en mono, una línea fina y la cita del dueño en itálica con flecha (BR-14; si no hay cita, se omite).
2. **Destacados:** carrusel con scroll-snap. La tarjeta activa (~300 px) va elevada: superficie más clara, sombra profunda y filo del acento. Lleva etiqueta, guardar, chips (transmisión, km, ciudad), precio y año/color en itálica. La siguiente se asoma al 92 % de escala y atenuada. Contador «01 / 06» y barra de progreso.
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
- Cambio de tinte de la barra coordinado con el scroll (`choreograph`) y probado con datos extremos (`break-ui`).
- Todo se desactiva con `prefers-reduced-motion`.
