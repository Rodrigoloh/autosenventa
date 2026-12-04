# Resumen público del anuncio

`getPublishedListings(ids?)` de `@/lib/public-marketplace` y `getMarketplacePage(filters, pageSize?)` de `@/lib/marketplace-queries` devuelven estos campos en cada tarjeta. `getPublicListing(id)` de `@/lib/public-listing-detail` expone los mismos cuatro en el detalle.

```ts
type PublicListingMetadata = {
  engine: string | null;
  transmission: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
};
```

- `engine` y `transmission` conservan el texto de la ficha. BR-21 podrá formatear el motor cuando se integre.
- `publishedAt` es el último evento en que el anuncio entró a `published`, incluida la reanudación y la reaprobación. Los anuncios legados sin eventos usan su fecha de publicación almacenada. «Recientes» ordena por esta fecha descendente y coloca al final los anuncios sin fecha.
- `updatedAt` registra el último cambio de contenido por el titular después de la primera publicación, aunque el cambio ocurra durante una revisión posterior. Incluye la ficha, sus secciones y fotos. Es `null` cuando no existe un cambio del titular registrado. Los cambios anteriores a la migración quedan sin inferir. Pausar, reanudar y moderar no cuentan.
- Las fechas son ISO 8601. El RPC de detalle conserva sus nombres SQL `published_at` y `updated_at`; el lector TypeScript los expone en camelCase.

## Transmisión en los filtros

`MarketplaceFilterInput.transmission?: "manual" | "automatica" | "otra" | ""`. La URL usa `transmision`, por ejemplo `/autos?transmision=automatica`. Omitirlo o enviar `""` deja todos los resultados. La categoría automática incluye Automática, Automatizada, CVT y DCT. Un valor vacío queda fuera de esta faceta y de los resultados cuando hay un filtro de transmisión.

`getExploreCounts(filters)` agrega `transmission: { key, label, count }[]`, por orden Manual, Automática, Otra. Cada conteo respeta los demás filtros e ignora la selección de transmisión. Catálogo, `getMarketplaceTotal(filters)` y las demás facetas aplican la misma selección. Los controles visuales quedan a cargo de Diseño.
