// src/charts/geo/geoParts.ts
// Pieces the geo charts share: each country's level and hover text, and
// drawing the countries.
import * as d3 from "d3";
import { valueFormat } from "@charts/format";
import { withUnit } from "@charts/labelParts";
import { fadeIn } from "@charts/motion";
import type { Geo } from "@charts/shapes";
import { type Country, countryKey, worldCountries } from "./worldMap";

/** The number of colors the values are shaded in (`--chart-level-*`). */
const levels = 5;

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
  const [lo = 0, hi = 1] = d3.extent(data.regions, (r) => r.value);
  const level = d3
    .scaleQuantize<number>()
    .domain(lo === hi ? [lo, lo + 1] : [lo, hi])
    .range(d3.range(1, levels + 1));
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
