// src/charts/records/parallelCoordinates.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import { numberFormat, valueFormat } from "@charts/format";
import { fadeIn, fadeName } from "@charts/motion";
import type { RecordField, RecordRow, Records } from "@charts/shapes";
import { seriesColor, spreadApart, textWidth } from "@charts/labelParts";

/** The height of a line of an axis title. */
const titleLine = 11;

/** Space between a title and the top of its axis. */
const titleGap = 6;

/** Space between the last axis and a row's name. */
const nameGap = 8;

/** The least distance between two names, so they don't overlap. */
const nameStep = 11;

/** Names are left out when they would leave each axis less room. */
const minAxisGap = 34;

/** Space between an axis and its numbers: the tick and a gap. */
const tickRoom = 9;

/** Axes closer than this write only the numbers at their ends. */
const minTickGap = 45;

/** Space between two titles on the same row. */
const titleSpace = 6;

type Axis = { field: RecordField; f: number };
type Line = { row: RecordRow; k: number };
type Name = { line: Line; y: number };

/**
 * A field's unit after a value: after a space when it is a word ("84
 * years"), straight after when it is a sign ("92%").
 */
const withUnit = ({ unit }: RecordField) =>
  !unit ? "" : /^\p{L}/u.test(unit) ? ` ${unit}` : unit;

/** The lines of a field's title: its name, then its unit. */
const titleLines = (field: RecordField) =>
  field.unit ? [field.name, field.unit] : [field.name];

/**
 * Rows measured on several fields: one vertical axis per field, in field
 * order, each scaled to its field's values, and one line per row through
 * its value on each axis. Each row has its own color and its name at the
 * right end, when there is room; hovering a line brings it forward and
 * shows its values. Titles too wide for the space between axes take turns
 * on as many rows as they need, and axes too close for their numbers
 * write only their ends. New lines fade in; the axes appear in place on load.
 */
const parallelCoordinates: ChartFactory<Records> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const axes = svg.append("g").attr("class", "pc-axes");
  const lines = svg.append("g").attr("class", "pc-lines");
  const names = svg.append("g").attr("class", "pc-names");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Records = { fields: [], rows: [] };
  let destroyed = false;
  let axesDrawn = false;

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

    const fieldCount = data.fields.length;
    const rows = fieldCount ? data.rows : [];

    const y = data.fields.map((_, f) =>
      d3
        .scaleLinear()
        .domain(d3.extent(rows, (r) => r.values[f]) as [number, number])
        .nice(),
    );
    // A field whose rows all share one value draws them mid-axis.
    y.forEach((s) => {
      const [a, b] = s.domain();
      if (a === undefined || a === b) s.domain([(a ?? 0) - 1, (a ?? 0) + 1]);
    });
    const tickCount = Math.max(2, Math.floor((size.height - 2 * margin) / 50));

    // Room at the left for the first axis's numbers and half its title,
    // and at the right for half the last title.
    const halfTitle = (f: number) =>
      data.fields[f]
        ? (d3.max(titleLines(data.fields[f]), textWidth) ?? 0) / 2
        : 0;
    const firstTicks = y[0]
      ? y[0].ticks(tickCount).map(numberFormat(y[0], opts.locale))
      : [];
    const left =
      margin +
      Math.max(halfTitle(0), (d3.max(firstTicks, textWidth) ?? 0) + tickRoom);
    const right = size.width - margin - halfTitle(fieldCount - 1);

    // Names on the right, if the axes keep enough room beside them.
    const nameRoom = (d3.max(rows, (r) => textWidth(r.label)) ?? 0) + nameGap;
    const withNames =
      rows.length > 0 &&
      (size.width - margin - nameRoom - left) / Math.max(1, fieldCount - 1) >=
        minAxisGap;
    const x = d3
      .scalePoint<number>()
      .domain(d3.range(fieldCount))
      .range([left, withNames ? size.width - margin - nameRoom : right]);

    // Titles take turns on as many rows as it takes for the widest to fit
    // between its neighbours on the same row.
    const gap = fieldCount > 1 ? x.step() : Infinity;
    const widest =
      d3.max(data.fields, (f) => d3.max(titleLines(f), textWidth)) ?? 0;
    const titleRows = Math.max(
      1,
      Math.min(fieldCount, Math.ceil((widest + titleSpace) / gap)),
    );
    const blockLines = d3.max(data.fields, (f) => titleLines(f).length) ?? 1;
    const top = margin + titleRows * blockLines * titleLine + titleGap;
    const bottom = Math.max(top, size.height - margin);
    y.forEach((s) => s.range([bottom, top]));

    const axisItems: Axis[] = data.fields.map((field, f) => ({ field, f }));
    const axisGroups = axes
      .selectAll<SVGGElement, Axis>("g.pc-axis")
      .data(axisItems, (a) => a.field.name)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "pc-axis")
          .attr("transform", (a) => `translate(${x(a.f)},0)`);
        g.append("g").attr("class", "pc-ticks");
        g.append("text")
          .attr("class", "axis-title")
          .attr("text-anchor", "middle");
        return g.call(fade);
      });
    (axesDrawn ? animate(axisGroups) : axisGroups).attr(
      "transform",
      (a) => `translate(${x(a.f)},0)`,
    );
    axisGroups.each(function (a) {
      const ticks = d3.select(this).select<SVGGElement>("g.pc-ticks");
      const scale = y[a.f];
      const axis = d3
        .axisLeft(scale)
        .ticks(tickCount)
        .tickFormat(numberFormat(scale, opts.locale));
      if (gap < minTickGap) axis.tickValues(scale.domain());
      (axesDrawn ? animate(ticks) : ticks).call(axis);
    });
    // The title, on its row: axes take the rows in turn.
    axisGroups
      .select<SVGTextElement>("text.axis-title")
      .attr("y", (a) => {
        const row = a.f % titleRows;
        return margin + row * blockLines * titleLine;
      })
      .selectAll("tspan")
      .data((a) => titleLines(a.field))
      .join("tspan")
      .attr("x", 0)
      .attr("dy", (_, i) => (i ? titleLine : titleLine - 2))
      .text((t) => t);

    const format = valueFormat(opts.locale);
    const path = (l: Line) =>
      d3.line()(
        data.fields.map((_, f): [number, number] => [
          x(f)!,
          y[f](l.row.values[f] ?? 0),
        ]),
      ) ?? "";
    const lineItems: Line[] = rows.map((row, k) => ({ row, k }));
    const paths = lines
      .selectAll<SVGPathElement, Line>("path.pc-line")
      .data(lineItems, (l) => l.row.label)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "pc-line")
          .attr("fill", "none")
          .attr("stroke", "currentcolor")
          .attr("d", path)
          .call((p) => p.append("title"))
          .call(fade),
      )
      .attr("data-series", (l) => seriesColor(l.k));
    paths
      .select("title")
      .text((l) =>
        [
          l.row.label,
          ...data.fields.map(
            (field, f) =>
              `${field.name}: ${format(l.row.values[f] ?? 0)}${withUnit(field)}`,
          ),
        ].join("\n"),
      );
    animate(paths).attr("d", path);

    // Each name beside its line's end, moved apart so none overlap.
    const last = fieldCount - 1;
    const placed: Name[] = withNames
      ? spreadApart(
          lineItems.map((line) => ({
            line,
            y: y[last](line.row.values[last] ?? 0),
          })),
          top,
          bottom,
          nameStep,
        )
      : [];
    const texts = names
      .selectAll<SVGTextElement, Name>("text")
      .data(placed, (n) => n.line.row.label)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "series-name")
          .attr("dy", "0.35em")
          .attr("x", x(last)! + nameGap)
          .attr("y", (n) => n.y)
          .call(fade),
      )
      .attr("data-series", (n) => seriesColor(n.line.k))
      .text((n) => n.line.row.label);
    animate(texts)
      .attr("x", x(last)! + nameGap)
      .attr("y", (n) => n.y);

    if (rows.length) axesDrawn = true;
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

export default parallelCoordinates;
