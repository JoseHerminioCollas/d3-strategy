// src/charts/geo/worldMap.ts
// The world map the geo charts draw: country shapes from world-atlas.
import type { Feature, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";

/** A country's shape. `id` is its ISO 3166-1 numeric code, when it has one. */
export type Country = Feature<Geometry, { name: string }> & { id?: string };

/** Antarctica has no figures in most data and takes much of a flat map. */
const left = new Set(["010"]);

let countries: Country[] | undefined;

/**
 * The countries of the world, Antarctica left out, at 1:110 million: small
 * enough to bundle and detailed enough for a chart. Built once.
 */
export const worldCountries = (): Country[] => {
  if (!countries) {
    const topology = world as unknown as Topology<{
      countries: GeometryCollection<{ name: string }>;
    }>;
    countries = (
      feature(topology, topology.objects.countries).features as Country[]
    ).filter((c) => !left.has(String(c.id)));
  }
  return countries;
};

/** A key for a country: its id, or its name for the few with no id. */
export const countryKey = (c: Country) => c.id ?? c.properties.name;
