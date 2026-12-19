// src/charts/geo/choropleth.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { valueFormat } from "@charts/format";
import { withUnit } from "@charts/labelParts";
import { fadeIn, fadeName } from "@charts/motion";
import type { Geo } from "@charts/shapes";
import { type Country, countryKey, worldCountries } from "./worldMap";

/** The number of colors the values are shaded in (`--chart-level-*`). */
const levels = 5;

/** The outline of the whole globe, which the flat map is fitted to. */
const sphere: d3.GeoPermissibleObjects = { type: "Sphere" };

/**
 * A world map with each country shaded light to dark in five levels by
 * its value, from the smallest to the largest; a country with no value is
 * left in the plain no-data color. The map (Natural Earth projection,
 * Antarctica left out) is the largest that fits inside the margin. Each
 * country has its name and value as hover text. Countries fade in when
 * first drawn; new values change their level at once.
 */
const choropleth: ChartFactory<Geo, ChartOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const outline = svg.append("path").attr("class", "geo-sphere");
  const shapes = svg.append("g").attr("class", "countries");
  const projection = d3.geoNaturalEarth1();
  const path = d3.geoPath(projection);

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Geo = { regions: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    const { margin } = opts;
    const box: [[number, number], [number, number]] = [
      [margin, margin],
      [
        Math.max(margin + 1, size.width - margin),
        Math.max(margin + 1, size.height - margin),
      ],
    ];
    // Fitted to the countries drawn, so the space Antarctica would take
    // goes to the rest of the map; the sea, which reaches further south,
    // is cut off at the margin.
    projection.clipExtent(null).fitExtent(box, {
      type: "FeatureCollection",
      features: worldCountries(),
    });
    projection.clipExtent(box);
    outline.attr("d", path(sphere));
  }

  function render(data: Geo, animated: boolean) {
    current = data;
    const smooth = animated && opts.duration > 0;
    const values = new Map(data.regions.map((r) => [r.id, r.value]));
    const [lo = 0, hi = 1] = d3.extent(data.regions, (r) => r.value);
    const level = d3
      .scaleQuantize<number>()
      .domain(lo === hi ? [lo, lo + 1] : [lo, hi])
      .range(d3.range(1, levels + 1));
    const format = valueFormat(opts.locale);
    const unit = withUnit(data);
    const valueOf = (c: Country) =>
      c.id === undefined ? undefined : values.get(c.id);

    // The map is drawn only when there is data, so an empty chart is empty.
    const shown = data.regions.length ? worldCountries() : [];
    outline.attr("display", shown.length ? null : "none");
    const countries = shapes
      .selectAll<SVGPathElement, Country>("path.country")
      .data(shown, countryKey)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "country")
          .call((s) => s.append("title"))
          .call((s) => fadeIn(s, smooth, opts.duration)),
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
  }

  function update(data: Geo, options?: ChartOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      layout();
    }
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt().interrupt(fadeName);
    layout();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default choropleth;
