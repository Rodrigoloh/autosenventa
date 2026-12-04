import { countExplore, type ExploreFilters, type ExploreItem, type GetExploreCounts } from "@/lib/explore";

/**
 * Adaptador simulado de BR-17 para /dev/ui. Mismo contrato que tendrá el de Codex:
 * getExploreCounts(filters) -> { style, budget, era, brand }, cada faceta sin su propio filtro.
 * Datos ficticios, con huecos a propósito (precio, año y estilo faltantes).
 */
const brands = ["Mazda", "Porsche", "BMW", "Volkswagen", "Nissan", "Mercedes-Benz"];
const styles = ["Coupé", "Convertible", "Sedán", "Hatchback", "SUV", "Pickup", null];
const items: ExploreItem[] = Array.from({ length: 64 }, (_, i) => ({
  priceMxn: i % 9 === 0 ? null : 120_000 + ((i * 97_000) % 2_600_000),
  year: i % 11 === 0 ? null : 1962 + ((i * 7) % 62),
  bodyStyle: styles[i % styles.length],
  brandName: brands[i % brands.length],
}));

export const getExploreCountsMock: GetExploreCounts = async (filters: ExploreFilters) => countExplore(items, filters);
