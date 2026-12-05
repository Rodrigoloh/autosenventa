# Release 2 · Catálogo

Importar `getMunicipalityById(id: string): Promise<MunicipalitySuggestion | null>` de `@/app/autos/location-actions`. `MunicipalitySuggestion` de `@/lib/marketplace-location` es `{ id: string; name: string; state: string }`. La consulta admite lectores anónimos. `id` es la clave INEGI de cinco dígitos con ceros iniciales. Una clave inválida o inexistente devuelve `null`. La función lanza un error si falla la consulta.

Para un enlace compartido, resolver `location.municipalityId` y usar el `name` del resultado. `state` permite mostrar el nombre completo cuando haga falta. Las coordenadas y los registros privados quedan fuera del resultado. Mantener la etiqueta «tu municipio» si no hay resultado. La consulta requiere `202612050003_marketplace_municipality_lookup.sql`, pendiente de aplicar en staging.

Presupuesto y época aceptan una sola clave o los extremos de tramos contiguos, por ejemplo `presupuesto=250k-500k..1m-2m&epoca=1980s..2000s`. El catálogo y el total en vivo comparten el mismo límite inferior inclusivo y superior exclusivo. Si se seleccionan todos los tramos, se omite esa restricción y se cuentan también los anuncios sin el dato. Cada faceta ignora sólo su propia selección y conserva las de las demás.
