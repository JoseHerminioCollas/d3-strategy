// src/charts/pieChart.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import type { LabelledValue } from "./shapes";

type Slice = d3.PieArcDatum<LabelledValue>;

/** Slices narrower than this angle, in radians, get no label. */
const minLabelAngle = 0.2;

/** The number of slice colors in the CSS palette (`--chart-slice-1..6`). */
const paletteSize = 6;

/**
 * The palette color, 1 to paletteSize, for slice i of n. Colors go round
 * in turn; the last slice skips the first slice's color, since the two
 * meet where the circle closes.
 */
function sliceColor(i: number, n: number): number {
  const color = (i % paletteSize) + 1;
  return i === n - 1 && i > 0 && color === 1 ? 2 : color;
}

/**
 * One slice per labelled value, in the order given, each labelled with its
 * name. Negative values count as zero. Each slice gets a palette index in
 * `data-color`; the colors themselves come from CSS (rule 9).
 */
const pieChart: ChartFactory<LabelledValue[]> = ({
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
  const arc = d3.arc<Slice>().innerRadius(0);
  const labelArc = d3.arc<Slice>();

  // The angles each slice was last drawn with, so a transition can turn
  // the slice from where it was rather than from zero.
  const drawn = new WeakMap<SVGPathElement, Slice>();

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: LabelledValue[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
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
    arc.outerRadius(radius);
    labelArc.innerRadius(radius * 0.7).outerRadius(radius * 0.7);
  }

  function render(data: LabelledValue[], animated: boolean) {
    current = data;
    const { duration } = opts;
    const smooth = animated && duration > 0;
    const arcs = pie(data);

    // Keyed by label, so a slice keeps its node when its value changes.
    const paths = slices
      .selectAll<SVGPathElement, Slice>("path")
      .data(arcs, (d) => d.data.label)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "slice")
          .each(function (d) {
            // A new slice grows from zero width at its start angle.
            drawn.set(this, { ...d, endAngle: d.startAngle });
          }),
      )
      .order()
      .attr("data-color", (_, i) => sliceColor(i, arcs.length));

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

  function update(data: LabelledValue[], options?: ChartOptions) {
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
