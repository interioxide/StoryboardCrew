import countries50m from "world-atlas/countries-50m.json" with { type: "json" };
import { isCountryHighlighted } from "../../remotion/lib/geoMap.js";

type CountryGeom = { id?: string | number; properties?: { name?: string } };
const COUNTRY_GEOMS = (countries50m as unknown as { objects: { countries: { geometries: CountryGeom[] } } }).objects.countries.geometries;

/** Highlight names that match no Natural Earth 50m country (the borders GeoMap draws), by name, numeric id, or alias. */
export function unknownHighlightCountries(names: string[]): string[] {
  return names.filter(n => !COUNTRY_GEOMS.some(g => isCountryHighlighted(g.properties?.name, g.id, [n])));
}
