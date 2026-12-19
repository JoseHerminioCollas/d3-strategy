// src/charts/labelled/pieChart.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { valueFormat } from "@charts/format";
import type { LabelledValue } from "@charts/shapes";

type Slice = d3.PieArcDatum<LabelledValue>;

type PieOptions = ChartOptions & {
  /**
   * The radius of the hole in the middle, as a fraction of the pie's
   * radius, from 0 to 1. 0 draws a pie; more draws a donut.
   */
  hole: number;
};

/** Labels sit this far out, as a fraction of the radius, or further on a donut. */
const labelRadius = 0.7;

/** Slices narrower than this angle, in radians, get no label. */
const minLabelAngle = 0.2;

/** The number of slice colors in the CSS palette (`--chart-slice-1..12`). */
const paletteSize = 12;

/** Slices this many places apart or closer never share a color. */
const colorReach = 2;

/**
 * The palette color, 1 to paletteSize, for each of n slices. Colors go
 * round in turn. Where the circle closes, the last slices sit next to the
 * first ones, so a slice skips any color used within colorReach places of
 * it: a thin slice between two others then never hides two of the same
 * color meeting.
 */
function sliceColors(n: number): number[] {
  const colors: number[] = [];
  for (let i = 0; i < n; i++) {
    const near = new Set<number>();
    for (let k = 1; k <= colorReach; k++) {
      if (i - k >= 0) near.add(colors[i - k]);
      // Past the end, the circle goes on with the first slices.
      const ahead = (i + k) % n;
      if (i + k >= n && ahead < i) near.add(colors[ahead]);
    }
    let color = (i % paletteSize) + 1;
    for (let t = 1; near.has(color) && t < paletteSize; t++)
      color = ((i + t) % paletteSize) + 1;
    colors.push(color);
  }
  return colors;
}

/**
 * One slice per labelled value, in the order given, each labelled with its
 * name. Negative values count as zero. Each slice gets a palette index in
 * `data-color`; the colors themselves come from CSS (rule 9). Each
 * slice's name and value are its hover text, so a slice too narrow for a
 * label can still be read. With a `hole`, the same chart is a donut.
 */
const pieChart: ChartFactory<LabelledValue[], PieOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const slices = plot.append("g").attr("class", "slices");
  const labels = plot.append("g").attr("class", "slice-labels");

  const pie = d3
    .pie<LabelledValue>()
    .sort(null)
    .value((d) => Math.max(0, d.value));
  const arc = d3.arc<Slice>();
  const labelArc = d3.arc<Slice>();

  // The angles each slice was last drawn with, so a transition can turn
  // the slice from where it was rather than from zero.
  const drawn = new WeakMap<SVGPathElement, Slice>();

  let size: ChartSize = { width, height };
  let opts: PieOptions = initial;
  let current: LabelledValue[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: PieOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    const radius = Math.max(
      0,
      Math.min(size.width, size.height) / 2 - opts.margin,
    );
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    plot.attr("transform", `translate(${size.width / 2},${size.height / 2})`);
    const hole = Math.min(1, Math.max(0, opts.hole));
    arc.innerRadius(radius * hole).outerRadius(radius);
    // On a donut, labels go in the middle of the ring when that is further out.
    const at = radius * Math.max(labelRadius, (1 + hole) / 2);
    labelArc.innerRadius(at).outerRadius(at);
  }

  function render(data: LabelledValue[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const smooth = animated && duration > 0;
    const arcs = pie(data);
    const colors = sliceColors(arcs.length);
    const format = valueFormat(opts.locale);

    // Keyed by label, so a slice keeps its node when its value changes.
    const paths = slices
      .selectAll<SVGPathElement, Slice>("path")
      .data(arcs, (d) => d.data.label)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "slice")
          .call((p) => p.append("title"))
          .each(function (d) {
            // A new slice grows from zero width at its start angle.
            drawn.set(this, { ...d, endAngle: d.startAngle });
          }),
      )
      .order()
      .attr("data-color", (_, i) => colors[i]);
    paths
      .select("title")
      .text((d) => `${d.data.label}: ${format(d.data.value)}`);

    if (smooth) {
      paths
        .transition()
        .duration(duration)
        .attrTween("d", function (d) {
          const turn = d3.interpolate(drawn.get(this) ?? d, d);
          drawn.set(this, d);
          return (t) => arc(turn(t)) ?? "";
        });
    } else {
      paths.each(function (d) {
        drawn.set(this, d);
      });
      paths.attr("d", (d) => arc(d));
    }

    const place = (d: Slice) => `translate(${labelArc.centroid(d)})`;
    const texts = labels
      .selectAll<SVGTextElement, Slice>("text")
      .data(arcs, (d) => d.data.label)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "slice-label")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("transform", place),
      )
      .text((d) => d.data.label)
      .attr("display", (d) =>
        d.endAngle - d.startAngle < minLabelAngle ? "none" : null,
      );
    (smooth ? texts.transition().duration(duration) : texts).attr(
      "transform",
      place,
    );
  }

  function update(data: LabelledValue[], options?: PieOptions) {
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
    root.selectAll("*").interrupt();
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default pieChart;
