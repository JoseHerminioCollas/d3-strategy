// src/charts/records/radar.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { valueFormat } from "@charts/format";
import { drawKey, keyLine, seriesColor, textWidth } from "@charts/labelParts";
import { fadeIn, fadeName } from "@charts/motion";
import type { RecordField, RecordRow, Records } from "@charts/shapes";
import { fieldScale, rowTitle, titleLines } from "./recordsParts";

/** The height of a line of a spoke's title. */
const titleLine = 11;

/** Space between a spoke's end and its title. */
const titleGap = 6;

/** Space between the key and the radar. */
const keyGap = 8;

/** The share of the radius left empty at the centre, so a field's
 * smallest value is still a point on its spoke, not the centre. */
const hole = 0.15;

/**
 * The ways a spoke's title can be written, longest first: name and unit;
 * a word a line, then the unit; a word a line, with the unit left to the
 * hover text.
 */
const titleStyles: ((field: RecordField) => string[])[] = [
  titleLines,
  (field) => [...field.name.split(" "), ...(field.unit ? [field.unit] : [])],
  (field) => field.name.split(" "),
];

/** A title style is used once the radar keeps this share of the room. */
const enough = 0.6;

/**
 * The largest radius that keeps every spoke's title, as `lines`, inside
 * a box `halfWidth` by `halfHeight` each way from the centre. A title is
 * beyond its spoke's end: to the side for a spoke leaning left or right,
 * and above or below it for one leaning up or down.
 */
function fitRadius(
  angles: number[],
  lines: string[][],
  halfWidth: number,
  halfHeight: number,
) {
  let radius = Math.min(halfWidth, halfHeight);
  angles.forEach((angle, f) => {
    const w = d3.max(lines[f], textWidth) ?? 0;
    const h = lines[f].length * titleLine;
    const sin = Math.abs(Math.sin(angle));
    const cos = Math.cos(angle);
    if (sin > 0.1) radius = Math.min(radius, (halfWidth - w) / sin - titleGap);
    else if (w / 2 > halfWidth) radius = 0;
    if (Math.abs(cos) > 0.1) {
      // A spoke leaning up or down has its title's whole height past
      // its end, as the titles are drawn.
      radius = Math.min(radius, (halfHeight - h) / Math.abs(cos));
    } else radius = Math.min(radius, halfHeight - h / 2);
  });
  return Math.max(0, radius);
}

/** The rings drawn across the spokes, as shares of each spoke's scale. */
const rings = [0, 0.25, 0.5, 0.75, 1];

type Spoke = { field: RecordField; f: number; angle: number; lines: string[] };
type Area = { row: RecordRow; k: number };

/**
 * Rows measured on several fields, drawn around a circle: one spoke per
 * field, clockwise from the top in field order, each scaled from its
 * field's smallest value near the centre to its largest at the end, and
 * one closed shape per row through its value on each spoke. A key above
 * names each row's color; hovering a shape brings it forward and shows
 * its values. New shapes fade in.
 */
const radar: ChartFactory<Records> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const key = svg.append("g").attr("class", "key");
  const plot = svg.append("g").attr("class", "radar");
  const grid = plot.append("g").attr("class", "radar-grid");
  const areas = plot.append("g").attr("class", "radar-areas");
  const titles = plot.append("g").attr("class", "radar-titles");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Records = { fields: [], rows: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Records, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (smooth ? s.transition().duration(duration) : s) as unknown as S;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fade = (s: d3.Selection<any, any, any, any>) =>
      fadeIn(s, smooth, duration);

    const n = data.fields.length;
    const rows = n ? data.rows : [];

    key.attr("transform", `translate(0,${margin + keyLine / 2})`);
    const keyHeight = drawKey(
      key,
      rows.map((r) => r.label),
      [margin, size.width - margin],
      fade,
    );

    // The radar fills the room under the key, leaving room for each
    // spoke's title; titles are shortened when they leave too little.
    const top = margin + (keyHeight ? keyHeight + keyGap : 0);
    const bottom = size.height - margin;
    const halfWidth = (size.width - 2 * margin) / 2;
    const halfHeight = Math.max(0, (bottom - top) / 2);
    const angles = data.fields.map((_, f) => (2 * Math.PI * f) / n);
    const full = Math.min(halfWidth, halfHeight);
    let lines = data.fields.map(titleLines);
    let radius = 0;
    for (const style of titleStyles) {
      lines = data.fields.map(style);
      radius = fitRadius(angles, lines, halfWidth, halfHeight);
      if (radius >= full * enough) break;
    }

    const cx = size.width / 2;
    const cy = (top + bottom) / 2;
    plot.attr("transform", `translate(${cx},${cy})`);

    const spokes: Spoke[] = data.fields.map((field, f) => ({
      field,
      f,
      angle: angles[f],
      lines: lines[f],
    }));
    const r = data.fields.map((_, f) =>
      fieldScale(rows, f).range([radius * hole, radius]),
    );
    const at = (angle: number, length: number): [number, number] => [
      length * Math.sin(angle),
      -length * Math.cos(angle),
    ];

    // Rings at the same share of every spoke, and the spokes.
    const ringRadius = (share: number) =>
      radius * hole + share * radius * (1 - hole);
    grid
      .selectAll<SVGPathElement, number>("path.radar-ring")
      .data(n ? rings : [])
      .join("path")
      .attr("class", "radar-ring")
      .attr("fill", "none")
      .attr(
        "d",
        (share) =>
          d3.line().curve(d3.curveLinearClosed)(
            spokes.map((s) => at(s.angle, ringRadius(share))),
          ) ?? "",
      );
    grid
      .selectAll<SVGLineElement, Spoke>("line.radar-spoke")
      .data(spokes, (s) => s.field.name)
      .join("line")
      .attr("class", "radar-spoke")
      .attr("x2", (s) => at(s.angle, radius)[0])
      .attr("y2", (s) => at(s.angle, radius)[1]);

    // Each title beyond its spoke's end, anchored away from the centre.
    titles
      .selectAll<SVGTextElement, Spoke>("text.axis-title")
      .data(spokes, (s) => s.field.name)
      .join("text")
      .attr("class", "axis-title")
      .attr("text-anchor", (s) => {
        const sin = Math.sin(s.angle);
        return sin > 0.1 ? "start" : sin < -0.1 ? "end" : "middle";
      })
      .attr("transform", (s) => {
        const [x, y] = at(s.angle, radius + titleGap);
        const count = s.lines.length;
        const cos = Math.cos(s.angle);
        // Above the radar the last line sits on the spoke's end; below
        // it, the first; at the sides, the lines are centred on it.
        const shift =
          cos > 0.1
            ? -(count - 1) * titleLine
            : cos < -0.1
              ? titleLine - 2
              : (-(count - 1) * titleLine) / 2 + 3;
        return `translate(${x},${y + shift})`;
      })
      .selectAll("tspan")
      .data((s) => s.lines)
      .join("tspan")
      .attr("x", 0)
      .attr("dy", (_, i) => (i ? titleLine : 0))
      .text((t) => t);

    const format = valueFormat(opts.locale);
    const shape = (a: Area) =>
      d3.line().curve(d3.curveLinearClosed)(
        spokes.map((s) => at(s.angle, r[s.f](a.row.values[s.f] ?? 0))),
      ) ?? "";
    const items: Area[] = rows.map((row, k) => ({ row, k }));
    const paths = areas
      .selectAll<SVGPathElement, Area>("path.radar-area")
      .data(items, (a) => a.row.label)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "radar-area")
          .attr("d", shape)
          .call((p) => p.append("title"))
          .call(fade),
      )
      .attr("data-series", (a) => seriesColor(a.k));
    paths.select("title").text((a) => rowTitle(a.row, data.fields, format));
    animate(paths).attr("d", shape);
  }

  function update(data: Records, options?: ChartOptions) {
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
    root.selectAll("*").interrupt();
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

export default radar;
