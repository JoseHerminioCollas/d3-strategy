// src/charts/records/parallelCoordinates.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { numberFormat, valueFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import type { RecordField, RecordRow, Records } from "@charts/core/shapes";
import { fieldScale, rowTitle, titleStyles } from "./recordsParts";
import { firstFit } from "@charts/core/labels";
import {
  lineHeight,
  minTextSize,
  nameSize,
  seriesColor,
  spreadApart,
  textWidth,
  textWidthAt,
  tickCount,
  tickSize,
  yTickSpacing,
} from "@charts/core/labelParts";

/** The height of a line of an axis title. */
const titleLine = lineHeight();

/**
 * Titles are shortened (titleStyles) when written in full they would take
 * more rows than this: each row costs the lines their height.
 */
const maxTitleRows = 2;

/** A title of the field's name on one line, its unit left to the hover text. */
const nameOnly = (field: RecordField) => [field.name];

/** Space between a title and the line up to it from its axis. */
const flagGap = 4;

/** Space between a title and the top of its axis. */
const titleGap = 6;

/** Space between the last axis and a row's name. */
const nameGap = 8;

/** Full-size names are written if they leave each axis this much room. */
const minAxisGap = 34;

/**
 * Where they don't, names are written smaller and into the margin, up to
 * this far from the chart's edge, and left out only if the axes would be
 * closer than the least gap.
 */
const nameEdge = 4;
const minAxisGapTight = 22;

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
 * Rows measured on several fields: one vertical axis per field, in field
 * order, each scaled to its field's values, and one line per row through
 * its value on each axis. Each row has its own color and its name at the
 * right end, written smaller in a narrow chart and left out in one too
 * narrow for that; hovering a line brings it forward and
 * shows its values. Titles too wide for the space between axes are
 * written like flags, on as many rows as they need, each beside a line up
 * from its axis, and axes too close for their numbers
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
    const animate = animator(smooth, duration);
    const animateAxis = animator(smooth && axesDrawn, duration);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fade = (s: d3.Selection<any, any, any, any>) =>
      fadeIn(s, smooth, duration);

    const fieldCount = data.fields.length;
    const rows = fieldCount ? data.rows : [];

    const y = data.fields.map((_, f) => fieldScale(rows, f));
    const yTicks = tickCount(size.height - 2 * margin, yTickSpacing);

    const firstTicks = y[0]
      ? y[0].ticks(yTicks).map(numberFormat(y[0], opts.locale, yTicks))
      : [];
    const tickWidth =
      (d3.max(firstTicks, (t) => textWidthAt(t, tickSize)) ?? 0) + tickRoom;
    const nameRoom = (fs: number) =>
      (d3.max(rows, (r) => textWidthAt(r.label, fs)) ?? 0) + nameGap;

    // Where the axes go, and the names' size if they fit, with the first
    // axis at `left` and the last no further than `right`.
    function placeAxes(left: number, right: number) {
      const nameEnd = (fs: number, edge: number, least: number) => {
        const end = Math.min(right, size.width - edge - nameRoom(fs));
        return (end - left) / Math.max(1, fieldCount - 1) >= least ? end : null;
      };
      const names = !rows.length
        ? null
        : (firstFit(nameSize, nameSize, (fs) =>
            nameEnd(fs, margin, minAxisGap),
          ) ??
          firstFit(nameSize - 1, minTextSize, (fs) =>
            nameEnd(fs, nameEdge, minAxisGapTight),
          ));
      const x = d3
        .scalePoint<number>()
        .domain(d3.range(fieldCount))
        .range([left, names?.fit ?? Math.max(left, right)]);
      return { names, x, gap: fieldCount > 1 ? x.step() : Infinity };
    }

    // The axes and titles for one way of writing the titles: each centred
    // over its axis if they all fit on one row, else as flags.
    function fit(style: (field: RecordField) => string[]) {
      const titles = data.fields.map(style);
      const blockLines = d3.max(titles, (t) => t.length) ?? 1;
      const widths = titles.map((t) => d3.max(t, textWidth) ?? 0);

      const centred = placeAxes(
        margin + Math.max((widths[0] ?? 0) / 2, tickWidth),
        size.width - margin - (widths[fieldCount - 1] ?? 0) / 2,
      );
      const clear = d3
        .pairs(widths)
        .every(([a, b]) => (a + b) / 2 + titleSpace <= centred.gap);
      if (clear)
        return {
          ...centred,
          titles,
          blockLines,
          flags: false,
          titleRow: widths.map(() => 0),
          titleRows: 1,
        };

      // Flags start at their axes, so the last axis leaves room for its
      // title, and those before it for theirs.
      const left = margin + tickWidth;
      const ends = widths.map((w, f) => {
        const room = size.width - nameEdge - flagGap - w - left;
        return f ? left + (room * (fieldCount - 1)) / f : Infinity;
      });
      const flagged = placeAxes(left, Math.min(size.width - margin, ...ends));
      // Each title goes under every earlier one that reaches over its
      // axis, so its line up from the axis crosses none of them.
      const titleRow: number[] = [];
      widths.forEach((_, f) => {
        const over = d3
          .range(f)
          .filter(
            (e) =>
              flagged.x(e)! + flagGap + widths[e] + titleSpace > flagged.x(f)!,
          );
        titleRow.push(1 + (d3.max(over, (e) => titleRow[e]) ?? -1));
      });
      return {
        ...flagged,
        titles,
        blockLines,
        flags: true,
        titleRow,
        titleRows: 1 + (d3.max(titleRow) ?? 0),
      };
    }
    // The first style whose titles fit on maxTitleRows rows; failing
    // that, the one whose titles take the least height.
    const fits = [...titleStyles, nameOnly].map(fit);
    const {
      titles,
      names: fitted,
      x,
      gap,
      ...title
    } = fits.find((t) => t.titleRows <= maxTitleRows) ??
    d3.least(fits, (t) => t.titleRows * t.blockLines)!;
    const { flags, titleRow, titleRows, blockLines } = title;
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
        g.append("line").attr("class", "pc-leader");
        g.append("text").attr("class", "axis-title");
        return g.call(fade);
      });
    animateAxis(axisGroups).attr("transform", (a) => `translate(${x(a.f)},0)`);
    // Axes close together write only their ends. Where even those would
    // reach the axis before, they are written short (1.6K), then smaller.
    const endsOnly = gap < minTickGap;
    const tickSpace = gap - tickRoom;
    const short = new Intl.NumberFormat(opts.locale, {
      notation: "compact",
      maximumSignificantDigits: 3,
    });
    const endsFit = (text: (v: number, f: number) => string, fs: number) =>
      y.every(
        (s, f) =>
          f === 0 ||
          s.domain().every((v) => textWidthAt(text(v, f), fs) <= tickSpace),
      );
    const full = y.map((s) => numberFormat(s, opts.locale, yTicks));
    const crowded = endsOnly && !endsFit((v, f) => full[f](v), tickSize);
    const numberSize = crowded
      ? (firstFit(tickSize, minTextSize, (fs) =>
          endsFit((v) => short.format(v), fs) ? true : null,
        )?.size ?? minTextSize)
      : tickSize;
    axisGroups.each(function (a) {
      const ticks = d3.select(this).select<SVGGElement>("g.pc-ticks");
      const scale = y[a.f];
      const axis = d3
        .axisLeft(scale)
        .ticks(yTicks)
        .tickFormat(crowded ? (v) => short.format(+v || 0) : full[a.f]);
      if (endsOnly) axis.tickValues(scale.domain());
      animateAxis(ticks).call(axis);
      ticks
        .selectAll(".tick text")
        .style("font-size", () =>
          numberSize < tickSize ? `${numberSize}px` : null,
        );
    });
    // The title, on its row, and as a flag the line up to it.
    const titleTop = (a: Axis) =>
      margin + titleRow[a.f] * blockLines * titleLine;
    axisGroups
      .select("line.pc-leader")
      .attr("display", flags ? null : "none")
      .attr("y1", top)
      .attr("y2", titleTop);
    axisGroups
      .select<SVGTextElement>("text.axis-title")
      .attr("text-anchor", flags ? "start" : "middle")
      .attr("y", titleTop)
      .selectAll("tspan")
      .data((a) => titles[a.f])
      .join("tspan")
      .attr("x", flags ? flagGap : 0)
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
    paths.select("title").text((l) => rowTitle(l.row, data.fields, format));
    animate(paths).attr("d", path);

    // Each name beside its line's end, moved apart so none overlap.
    const last = fieldCount - 1;
    const fontSize = fitted?.size ?? nameSize;
    const placed: Name[] = fitted
      ? spreadApart(
          lineItems.map((line) => ({
            line,
            y: y[last](line.row.values[last] ?? 0),
          })),
          top,
          bottom,
          lineHeight(fontSize),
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
      .style("font-size", () => (fontSize < nameSize ? `${fontSize}px` : null))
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
