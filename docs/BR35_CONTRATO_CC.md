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
