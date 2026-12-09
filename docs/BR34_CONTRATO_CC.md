# BR-34 · Contrato de catálogo para CC

El RPC sigue siendo de servidor (`service_role`). No exponer la clave al navegador. Las dos firmas se resuelven por nombres de argumentos en PostgREST.

| Modo | Firma SQL | Orden |
| --- | --- | --- |
| Páginas | `get_marketplace_catalog(filters jsonb, sort_order text, requested_page integer, page_size integer)` | Los órdenes existentes, con la semántica anterior de publicación reciente. |
| Cursor | `get_marketplace_catalog(filters jsonb, sort_order text, requested_page integer, page_size integer, after_published_at timestamptz, after_id uuid)` | `listings.published_at DESC NULLS LAST, id DESC`. Usar `sort_order: "newest"` y `requested_page: 1`. |

En modo cursor, mandar ambos parámetros adicionales. En la primera página ambos son `null`. Para avanzar, reenviar el objeto `nextCursor` tal cual, incluidos los timestamps con microsegundos y cualquier timestamp `null` con UUID. No convertir el timestamp a un objeto `Date`. El resultado incluye `ids`, `total`, `distanceKm`, `page: 1` y `nextCursor` (o `null` al acabar). Un anuncio nuevo situado antes del cursor aparece al reiniciar el feed. La paginación no es una instantánea de publicaciones, ediciones o eliminaciones concurrentes.

```ts
const filters = {
  year_min: 1990, year_max: 2010,
  price_min: 250_000, price_max: 650_000,
  style: ["Coupé", "Sedán"],
};

const args = { filters, sort_order: "newest", requested_page: 1, page_size: 12 };
const first = await server.rpc("get_marketplace_catalog", {
  ...args, after_published_at: null, after_id: null,
});
if (first.error) throw first.error;
if (first.data.nextCursor) {
  const next = await server.rpc("get_marketplace_catalog", {
    ...args, ...first.data.nextCursor,
  });
  if (next.error) throw next.error;
}
const count = await server.rpc("get_marketplace_total", { filters });
if (count.error) throw count.error;
```

Para páginas numeradas, omitir los dos parámetros de cursor. Por ejemplo, `server.rpc("get_marketplace_catalog", { ...args, requested_page: 2 })`. Se conservan `total`, `page`, `ids`, `distanceKm`, `brands` y `models`. `total` y el RPC de conteo representan todos los anuncios que coinciden con los filtros, independientemente de la posición del cursor.

Los límites libres aceptan números JSON enteros, no cadenas. Años de 1886 a 2100 y precios de 0 a 9 999 999 999 pesos. Ambos extremos son inclusivos. Uno puede omitirse o ser `null`. Un mínimo mayor que el máximo, un tipo incorrecto o un valor fuera del dominio devuelve SQLSTATE `22023`. Los tramos tradicionales `era` y `budget` conservan su máximo exclusivo. Si se combinan con rangos libres, deben cumplirse ambos.

`style` acepta una cadena o un arreglo JSON de cadenas, equivalente a `text[]` en el cliente. Los elementos del arreglo se combinan con OR. Se comparan sin distinguir mayúsculas, con espacios exteriores recortados y con acentos conservados. `[]`, `null` y la cadena vacía no filtran. Valores no textuales o elementos vacíos en el arreglo devuelven `22023`.

## Verificación del plan

`EXPLAIN (ANALYZE, BUFFERS)` con 8,000 anuncios de prueba, cursor intermedio y rangos de año, precio y dos estilos mostró que `listings_public_marketplace_order` soporta la comparación de la tupla del cursor y la búsqueda de fechas nulas. El conteo exacto recorrió el inventario filtrado por separado. Se conserva el índice existente.
