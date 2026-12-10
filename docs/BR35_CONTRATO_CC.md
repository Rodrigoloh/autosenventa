# BR-35 · Ubicación y folio público

## Catálogo

Se conservan las firmas de BR-34. El filtro de ubicación usa los centroides y el radio PostGIS de BR-23. El ID de municipio de INEGI se envía como texto para conservar ceros iniciales.

~~~sql
-- Página numerada
select public.get_marketplace_catalog(
  '{"location":{"municipalityId":"19039","radiusKm":50},
    "year_min":1990,"price_max":500000,"style":["Convertible","SUV"]}',
  'newest', 1, 12
);

-- Primera página por cursor. Para continuar, pasa ambos campos de nextCursor.
select public.get_marketplace_catalog(
  '{"location":{"municipalityId":"19039","radiusKm":50},
    "year_min":1990,"price_max":500000,"style":["Convertible","SUV"]}',
  'newest', 1, 12, null::timestamptz, null::uuid
);

select public.get_marketplace_total(
  '{"location":{"municipalityId":"19039","radiusKm":50},
    "year_min":1990,"price_max":500000,"style":["Convertible","SUV"]}'
);
~~~

El total abarca todos los resultados del filtro, también al avanzar con cursor. La búsqueda por folio completo o por sus dígitos usa el mismo campo de texto libre en ambas RPC y admite el prefijo en minúsculas.

~~~sql
select public.get_marketplace_catalog('{"q":"DRVN-1001"}', 'newest', 1, 12);
select public.get_marketplace_total('{"q":"1001"}');
~~~

## Folio

- Secuencia desde DRVN-1001. Se asigna al primer envío a revisión y se conserva al reenviar, publicar o archivar. La secuencia puede tener huecos y los folios eliminados no se reciclan.
- Los anuncios históricos que ya pasaron por envío o publicación reciben folio por su primer envío registrado, con fecha de publicación o creación como respaldo. El UUID desempata fechas iguales.
- Ficha pública. get_public_listing(target_listing_id uuid) agrega folio de tipo text nullable al final de la proyección. Conserva la visibilidad de la ficha y el UUID de la URL.
- Mis anuncios y revisión de staff. Seleccionar folio en public.listings bajo las políticas existentes. La cola de staff admite q=DRVN-1001 o q=1001. get_staff_dashboard() agrega folio en oldestPending y recentStaffActions cuando el evento tiene un anuncio visible.
- El cliente muestra el folio tal como lo devuelve la base. El borrador que nunca se ha enviado tiene folio nulo.

## Resolución del municipio al guardar

`marketplace_geo.lookup(city text, state text) returns text` es la función interna que usa el trigger cuando se guarda ciudad o estado como texto. Devuelve un ID INEGI de cinco dígitos si hay una única coincidencia dentro del estado indicado. La API y el formato de los filtros se mantienen.

| Ciudad | Estado escrito | ID |
| --- | --- | --- |
| MTY | NL, N.L. o Nvo. León | `19039` |
| GDL | Jal | `14039` |
| Toluca | EDO DE MEX, Edomex o Edo. Méx. | `15106` |
| Querétaro | Qro | `22014` |
| Cuauhtémoc | CDMX o DF | `09015` |
| Ciudad de México | CDMX | `null`, hace falta la alcaldía |
| Monterrey | Jalisco | `null` |

Si el vendedor elige un municipio, `setListingMunicipality(listingId, municipalityId)` sigue guardando el ID explícito. Cuando cambia el ID explícito, el trigger escribe el nombre y estado oficiales. Al autoguardar texto, el trigger conserva el texto escrito y calcula el ID. La migración de alias se aplica a futuros cambios de ubicación y deja intactos los datos históricos.

## Catálogo por estado completo

Las dos firmas de `get_marketplace_catalog` y `get_marketplace_total` aceptan `filters.location = {"stateId":"09"}`. El ID INEGI va como texto de dos dígitos, de `"01"` a `"32"`. Por ejemplo, `"09"` cubre las 16 alcaldías de CDMX y `"19"` los municipios de Nuevo León. Se usa el estado del `municipality_id` guardado. La selección por estado completo devuelve `distanceKm: {}`.

~~~sql
select public.get_marketplace_catalog(
  '{"location":{"stateId":"09"},"year_min":1990,"price_max":500000,"style":["Convertible","SUV"]}',
  'newest', 1, 12, null::timestamptz, null::uuid
);
select public.get_marketplace_total('{"location":{"stateId":"19"}}');
~~~

Para continuar, pasa ambos campos de `nextCursor` con los mismos filtros. El estado se envía como objeto con solo `stateId`. Un ID inválido o una combinación de estado con radio, municipio o coordenadas devuelve cero coincidencias en SQL. Los filtros de radio existentes conservan sus formatos.
