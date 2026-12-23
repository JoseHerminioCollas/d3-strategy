// src/charts/geo/geoParts.ts
// Pieces the geo charts share: each country's level and hover text,
// drawing the countries, and the key to their levels.
import * as d3 from "d3";
import { valueFormat } from "@charts/core/format";
import {
  drawLevelKey,
  levelCount,
  levelKeyRoom,
  withUnit,
} from "@charts/core/labelParts";
import { fadeIn } from "@charts/core/motion";
import type { Geo } from "@charts/core/shapes";
import { type Country, countryKey, worldCountries } from "./worldMap";

/** The room under the map for its key. */
export const mapKeyRoom = levelKeyRoom;

/** The smallest and largest values the levels run between. */
const valueRange = (data: Geo): [number, number] => {
  const [lo = 0, hi = 1] = d3.extent(data.regions, (r) => r.value);
  return lo === hi ? [lo, lo + 1] : [lo, hi];
};

/**
 * The key to the five levels (drawLevelKey), from the smallest value to
 * the largest with its unit, in the middle across `width` and in the
 * `mapKeyRoom` under `bottom`, the map's lowest edge. Hidden for empty
 * data.
 */
export function drawMapKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  data: Geo,
  width: number,
  bottom: number,
  locale?: string,
) {
  const format = valueFormat(locale);
  const [lo, hi] = valueRange(data);
  const keyWidth = drawLevelKey(g, [
    format(lo),
    `${format(hi)}${withUnit(data)}`,
  ]);
  g.attr("display", data.regions.length ? null : "none").attr(
    "transform",
    `translate(${(width - keyWidth) / 2},${bottom + mapKeyRoom / 2})`,
  );
}

/**
 * Draws the world's countries into `group` with `path`, each shaded light
 * to dark in five levels by its value in `data`, from the smallest to the
 * largest, or marked `no-data`; each has its name and value as hover text.
 * Nothing is drawn for empty data. New countries fade in when `smooth`.
 * Returns whether anything was drawn.
 */
export function drawCountries(
  group: d3.Selection<SVGGElement, undefined, null, undefined>,
  path: d3.GeoPath,
  data: Geo,
  smooth: boolean,
  duration: number,
  locale?: string,
) {
  const values = new Map(data.regions.map((r) => [r.id, r.value]));
  const level = d3
    .scaleQuantize<number>()
    .domain(valueRange(data))
    .range(d3.range(1, levelCount + 1));
  const format = valueFormat(locale);
  const unit = withUnit(data);
  const valueOf = (c: Country) =>
    c.id === undefined ? undefined : values.get(c.id);

  const shown = data.regions.length ? worldCountries() : [];
  const countries = group
    .selectAll<SVGPathElement, Country>("path.country")
    .data(shown, countryKey)
    .join((enter) =>
      enter
        .append("path")
        .attr("class", "country")
        .call((s) => s.append("title"))
        .call((s) => fadeIn(s, smooth, duration)),
    )
    .attr("d", path)
    .attr("data-level", (c) => {
      const v = valueOf(c);
      return v === undefined ? null : level(v);
    })
    .classed("no-data", (c) => valueOf(c) === undefined);
  countries.select("title").text((c) => {
    const v = valueOf(c);
    return `${c.properties.name}: ${
      v === undefined ? "no data" : `${format(v)}${unit}`
    }`;
  });
  return shown.length > 0;
}
