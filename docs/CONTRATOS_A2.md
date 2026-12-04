# Contratos A2

Base: `integration/release-1`. Esta rama entrega contratos y consultas para conectar la UI de A2. Los lectores visuales existentes de Release 1 todavía sirven durante la transición.

## BR-18 · Sugerencias

Importar `getSuggestions(query: string): Promise<Suggestion[]>` de `@/app/autos/filter-actions` y `Suggestion` de `@/lib/marketplace-filters`.

```ts
type Suggestion =
  | { kind: "brand"; id: string; label: string }
  | { kind: "model"; id: string; label: string; brand: { id: string; label: string } };
```

Desde dos caracteres, consulta marcas y modelos con anuncios visibles. Devuelve hasta ocho coincidencias por prefijo, sin distinguir acentos ni mayúsculas. Primero marcas, luego modelos con su marca. El enlace de catálogo usa etiquetas en `marca` y `modelo`. El adaptador simulado de Diseño sigue disponible para `/dev/ui`.

## BR-19 · Selección editorial

Importar de `@/app/editorial/actions`. Para la home, usar una sola llamada `getHomeEditorialSelection()` si se necesitan las tres selecciones a la vez.

```ts
type Pick = { listing: PublicListingSummary; source: "manual" | "automatic" };
type WeeklyPick = Pick & { startsAt: string; endsAt: string; quote: string | null };

getWeeklyPick(): Promise<WeeklyPick | null>
getPremiumPicks(): Promise<Pick[]>
getFeatured(): Promise<Pick[]>
getHomeEditorialSelection(): Promise<{
  weekly: WeeklyPick | null;
  premium: Pick[];
  featured: Pick[];
  nextRefreshAt: string;
}>
```

Premium devuelve hasta cuatro y Destacados normales hasta seis. Las tres listas son disjuntas y pueden traer menos si faltan fichas elegibles. Los componentes que esperan una tarjeta reciben `pick.listing`. El backend ya excluye los IDs del hero en `getFeatured()`.

El panel usa `getEditorialAdminState()` y `updateEditorial(command, expectedRevision)`. `EditorialAdminCommand` admite `scheduleWeekly`, `schedulePremium` y `cancel`. Responden con `{ ok: true, data }` o `{ ok: false, code }`. La capacidad editorial requiere `admin` habilitado. Un conflicto de revisión devuelve `CONFLICT`. La selección pública nunca incluye la auditoría.

## BR-23 · Municipio y radio

Importar `searchMunicipalities(query)`, `getCatalogWithLocation(filters, options?)` y `setListingMunicipality(listingId, municipalityId)` de `@/app/autos/location-actions`.

```ts
type RadiusKm = 10 | 25 | 50 | 100 | 250 | 500;
type MarketplaceLocation =
  | { municipalityId: string; radiusKm: RadiusKm }
  | { lat: number; lng: number; radiusKm: RadiusKm };

type MunicipalitySuggestion = { id: string; name: string; state: string };
```

- `searchMunicipalities(query): Promise<MunicipalitySuggestion[]>` devuelve hasta 12 coincidencias normalizadas y las claves de INEGI como texto de cinco caracteres.
- `MarketplaceFilterInput.location` es opcional. Omitirlo equivale a todo México. Con municipio, la URL usa `municipio=22014&radio=25`. Para coordenadas usar argumentos de la acción y conservarlas fuera de URLs y caché compartida.
- `getCatalogWithLocation(filters, { order?, page? })` devuelve `items, total, page, pageCount, brands, models`. Cada tarjeta agrega `distanceKm: number | null`, redondeado después de aplicar el radio. `getExploreCounts` y `getMarketplaceTotal` aceptan el mismo filtro.
- `setListingMunicipality` actualiza sólo un anuncio editable del titular. Una coincidencia legada inequívoca se asocia al municipio durante la migración y conserva el texto que ya tenía. Los anuncios sin clave siguen saliendo en todo México.

## Resumen público y transmisión

Importar `PublicListingSummary` de `@/lib/public-marketplace`. `engine`, `transmission`, `publishedAt` y `updatedAt` son `string | null`. En el detalle, `getPublicListing(id)` de `@/lib/public-listing-detail` expone las mismas fechas en camelCase.

`MarketplaceFilterInput.transmission` admite `"manual" | "automatica" | "otra" | ""`. En la URL usa `transmision`. Puede combinarse con `location` y todos los filtros de BR-17. `getExploreCounts` incluye `transmission: { key, label, count }[]` y esa faceta ignora sólo su propia selección. «Recientes» usa la última publicación. El conteo y las fichas utilizan el mismo predicado. Véase [PUBLIC_LISTING_SUMMARY.md](PUBLIC_LISTING_SUMMARY.md).

## Migraciones para staging

Aplicarlas únicamente después de que Release 1 esté publicada, con respaldo y un dry-run exacto. BR-18 tiene versión anterior a una migración ya aplicada en staging, por lo que el dry-run deberá incluir `--include-all`.

- `202612030003_marketplace_suggestions.sql`
- `202612040003_editorial_selections.sql`
- `202612040004_marketplace_location.sql`
- `202612040005_inegi_municipality_centroids.sql`
- `202612050001_public_listing_summary.sql`

El paquete conserva los RPC y parámetros de Release 1. Sus consumidores aceptan las propiedades públicas adicionales. Las migraciones preservan las fechas originales de la tabla base y el texto de ubicación legado.
