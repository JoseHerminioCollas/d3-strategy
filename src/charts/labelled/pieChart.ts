// src/charts/labelled/pieChart.ts
import * as d3 from "d3";
import { nameLabels } from "@charts/core/nameLabels";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawUnit } from "@charts/core/unit";
import { amountFormat, valueFormat } from "@charts/core/format";
import type { LabelledValue } from "@charts/core/shapes";
import { keyLine, textWidthAt, tickSize } from "@charts/core/labelParts";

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

/** The side of a key entry's color square, and the space after it. */
const swatch = 10;
const swatchGap = 4;
/** Space between two key entries side by side, and between pie and key. */
const entryGap = 12;
/** Beside the pie, the key's entries are at most this wide. */
const keyColumnWidth = 110;

/**
 * Where the key to the slices with no label goes: beside the pie when the
 * room to its right holds every entry in columns, else under it in rows
 * across the chart. Returns the room the key takes from the pie, its
 * entries' places from the key's top left, and its size.
 */
function keyLayout(
  entries: string[],
  width: number,
  height: number,
  margin: number,
) {
  const entryWidth = (t: string) =>
    swatch + swatchGap + textWidthAt(t, tickSize);
  if (!entries.length)
    return { beside: false, places: [], keyWidth: 0, keyHeight: 0 };
  // Beside: the pie as large as the height allows, the key in the width
  // left over.
  const rowsPerColumn = Math.max(
    1,
    Math.floor((height - 2 * margin) / keyLine),
  );
  const columns = Math.ceil(entries.length / rowsPerColumn);
  const columnWidth = Math.min(
    keyColumnWidth,
    Math.max(...entries.map(entryWidth)),
  );
  const besideWidth = columns * columnWidth + (columns - 1) * entryGap;
  if (width - height + 2 * margin - entryGap >= besideWidth) {
    const rows = Math.min(rowsPerColumn, entries.length);
    return {
      beside: true,
      places: entries.map((_, i): [number, number] => [
        Math.floor(i / rowsPerColumn) * (columnWidth + entryGap),
        (i % rowsPerColumn) * keyLine,
      ]),
      keyWidth: besideWidth,
      keyHeight: rows * keyLine,
    };
  }
  // Under: rows across the chart, each entry after the last.
  const across = width - 2 * margin;
  const places: [number, number][] = [];
  let x = 0;
  let row = 0;
  let widest = 0;
  for (const t of entries) {
    const w = entryWidth(t);
    if (x > 0 && x + w > across) {
      x = 0;
      row += 1;
    }
    places.push([x, row * keyLine]);
    x += w + entryGap;
    widest = Math.max(widest, x - entryGap);
  }
  return {
    beside: false,
    places,
    keyWidth: widest,
    keyHeight: (row + 1) * keyLine,
  };
}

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
 * slice's name and value are its hover text, and a slice too narrow for a
 * label is listed in a key, with its color, name and value: beside the
 * pie when there is room, else under it (keyLayout). With a `hole`, the
 * same chart is a donut.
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
  const key = svg.append("g").attr("class", "slice-key");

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
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  /**
   * The pie's radius and middle, in the room the key leaves it, and the
   * key's top left: pie and key together in the middle of the chart.
   */
  function place(keyed: ReturnType<typeof keyLayout>) {
    const { width, height } = size;
    const { margin } = opts;
    const { beside, keyWidth, keyHeight } = keyed;
    const roomWidth = beside ? width - keyWidth - entryGap : width;
    const roomHeight = beside
      ? height
      : height - keyHeight - (keyHeight ? entryGap / 2 : 0);
    const radius = Math.max(0, Math.min(roomWidth, roomHeight) / 2 - margin);
    let cx = width / 2;
    let cy = height / 2;
    let kx = 0;
    let ky = 0;
    if (beside) {
      const whole = 2 * radius + entryGap + keyWidth;
      cx = (width - whole) / 2 + radius;
      kx = cx + radius + entryGap;
      ky = (height - keyHeight) / 2 + keyLine / 2;
    } else if (keyHeight) {
      const whole = 2 * radius + entryGap / 2 + keyHeight;
      cy = (height - whole) / 2 + radius;
      kx = (width - keyWidth) / 2;
      ky = cy + radius + entryGap / 2 + keyLine / 2;
    }
    plot.attr("transform", `translate(${cx},${cy})`);
    key.attr("transform", `translate(${kx},${ky})`);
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
    const amount = amountFormat(opts);
    const unlabelled = (d: Slice) => d.endAngle - d.startAngle < minLabelAngle;

    // The key to the slices with no label, in the order of the pie.
    const keyed = arcs
      .map((d, i) => ({ d, color: colors[i] }))
      .filter(({ d }) => unlabelled(d));
    const entryText = ({ d }: { d: Slice }) =>
      `${d.data.label} ${format(d.data.value)}`;
    // The unit comes first in the key, the only place values are written.
    const unit = keyed.length && opts.unit ? [opts.unit] : [];
    const keyPlaces = keyLayout(
      [...unit, ...keyed.map(entryText)],
      size.width,
      size.height,
      opts.margin,
    );
    place(keyPlaces);
    const entries = key
      .selectAll<SVGGElement, (typeof keyed)[number]>("g.slice-key-entry")
      .data(keyed, (e) => e.d.data.label)
      .join((enter) => {
        const g = enter.append("g").attr("class", "slice-key-entry");
        g.append("rect")
          .attr("width", swatch)
          .attr("height", swatch)
          .attr("y", -swatch / 2);
        g.append("text")
          .attr("x", swatch + swatchGap)
          .attr("dy", "0.35em");
        return g;
      })
      .attr(
        "transform",
        (_, i) => `translate(${keyPlaces.places[i + unit.length]})`,
      );
    entries.select("rect").attr("data-color", (e) => e.color);
    entries.select("text").text(entryText);
    drawUnit(key, unit[0], [0, 3.5], "start", tickSize);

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
      .text((d) => `${d.data.label}: ${amount(d.data.value)}`);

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

    const labelAt = (d: Slice) => `translate(${labelArc.centroid(d)})`;
    const texts = nameLabels<Slice>(
      labels,
      arcs,
      (d) => d.data.label,
      (d) => `${d.data.label}: ${amount(d.data.value)}`,
      (t) =>
        t
          .attr("class", "slice-label")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("transform", labelAt),
    )
      .text((d) => d.data.label)
      .attr("display", (d) => (unlabelled(d) ? "none" : null));
    (smooth ? texts.transition().duration(duration) : texts).attr(
      "transform",
      labelAt,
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
