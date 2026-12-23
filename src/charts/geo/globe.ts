// src/charts/geo/globe.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { fadeName } from "@charts/core/motion";
import type { Geo } from "@charts/core/shapes";
import { drawCountries, drawMapKey, mapKeyRoom } from "./geoParts";

/** The outline of the globe. */
const sphere: d3.GeoPermissibleObjects = { type: "Sphere" };

/** Lines of latitude and longitude every 10°. */
const graticule = d3.geoGraticule10();

type GlobeOptions = ChartOptions & {
  /**
   * The point that faces the viewer, as [longitude, latitude] in degrees,
   * such as [15, 15] for Africa and Europe.
   */
  center: [number, number];
};

/**
 * The world as a globe seen from space (orthographic projection), turned
 * so that `center` faces the viewer: the half facing away is hidden. Each
 * country is shaded light to dark in five levels by its value, as in the
 * choropleth, with lines every 10° of latitude and longitude over the sea.
 * The globe is the largest circle that fits inside the margin, above a
 * key to the levels. Each
 * country has its name and value as hover text; countries fade in when
 * first drawn.
 */
const globe: ChartFactory<Geo, GlobeOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const sea = svg.append("path").attr("class", "geo-sphere");
  const lines = svg.append("path").attr("class", "graticule");
  const shapes = svg.append("g").attr("class", "countries");
  const key = svg.append("g");
  const projection = d3.geoOrthographic();
  const path = d3.geoPath(projection);

  let size: ChartSize = { width, height };
  let opts: GlobeOptions = initial;
  let current: Geo = { regions: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: GlobeOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    const { margin, center } = opts;
    const [longitude, latitude] = center;
    projection.rotate([-longitude, -latitude]).fitExtent(
      [
        [margin, margin],
        [
          Math.max(margin + 1, size.width - margin),
          Math.max(margin + 1, size.height - margin - mapKeyRoom),
        ],
      ],
      sphere,
    );
    sea.attr("d", path(sphere));
    lines.attr("d", path(graticule));
  }

  function render(data: Geo, animated: boolean) {
    current = data;
    const smooth = animated && opts.duration > 0;
    const drawn = drawCountries(
      shapes,
      path,
      data,
      smooth,
      opts.duration,
      opts.locale,
    );
    // Under the map's lowest edge, which is the margin's when the
    // height limits the map, higher when the width does.
    drawMapKey(key, data, size.width, path.bounds(sphere)[1][1], opts.locale);
    sea.attr("display", drawn ? null : "none");
    lines.attr("display", drawn ? null : "none");
  }

  function update(data: Geo, options?: GlobeOptions) {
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

export default globe;
