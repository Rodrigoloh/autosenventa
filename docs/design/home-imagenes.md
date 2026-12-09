# Imágenes de la home: Explorar

Cada tarjeta de Explorar lee `public/home/explorar/<slug>.jpg`. Si el archivo no existe, usa la foto de un anuncio publicado de esa categoría; si tampoco hay, queda solo el fondo.

## Medida

- 1600 × 1200 px (4:3), JPG, menos de 400 KB.
- En escritorio la tarjeta es 4:3. En móvil se muestra un cuadrado recortado al centro: deja el auto centrado y con aire a los lados.
- Estilo se ve al 55 % de opacidad, Época al 35 % y Presupuesto al 25 %, con degradado inferior: evita fondos muy claros.

## Nombres

| Pestaña | Categoría | Archivo |
|---|---|---|
| Estilo | Coupé | `coupe.jpg` |
| Estilo | Sedán | `sedan.jpg` |
| Estilo | Convertible | `convertible.jpg` |
| Estilo | Hatchback | `hatchback.jpg` |
| Estilo | SUV | `suv.jpg` |
| Estilo | Pickup | `pickup.jpg` |
| Estilo | Vagoneta | `wagon.jpg` |
| Estilo | Otro | `otro.jpg` |
| Época | Hasta 1979 | `epoca-through-1979.jpg` |
| Época | 1980–89 | `epoca-1980s.jpg` |
| Época | 1990–99 | `epoca-1990s.jpg` |
| Época | 2000–09 | `epoca-2000s.jpg` |
| Época | 2010 en adelante | `epoca-2010-plus.jpg` |
| Presupuesto | Menos de $250 mil | `presupuesto-under-250k.jpg` |
| Presupuesto | $250–500 mil | `presupuesto-250k-500k.jpg` |
| Presupuesto | $500 mil–1 millón | `presupuesto-500k-1m.jpg` |
| Presupuesto | $1–2 millones | `presupuesto-1m-2m.jpg` |
| Presupuesto | $2 millones o más | `presupuesto-2m-plus.jpg` |

Los nombres salen de `src/lib/explore-images.ts`. Hoy la carpeta está vacía, así que todas las tarjetas usan la foto de respaldo.
