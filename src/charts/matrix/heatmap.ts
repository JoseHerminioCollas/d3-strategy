// src/charts/matrix/heatmap.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { valueFormat } from "@charts/core/format";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import type { Matrix } from "@charts/core/shapes";
import {
  drawLevelKey,
  levelCount,
  levelKeyRoom,
  nameSize,
  textWidth,
  textWidthAt,
  valueSize,
} from "@charts/core/labelParts";

/** Space between a name and the grid. */
const nameGap = 4;

/** Space between neighboring cells, as a fraction of a cell. */
const cellGap = 0.06;

/** Names are at most this share of a row's height. */
const nameFill = 0.9;

/** Room under the grid for the caption. */
const captionRoom = 16;

/** From this level up the cell is dark, and its value written light. */
const darkLevel = 4;

type HeatmapOptions = ChartOptions & {
  /**
   * Written under the grid to say which way the values go, such as "From
   * each row's brand to each column's".
   */
  caption: string;
};

type Cell = { row: number; column: number; value: number };

/**
 * The table as a grid of cells, a row and a column per name, each cell
 * shaded light to dark in five levels by its value, from the smallest to
 * the largest. The grid is the largest square that fits; names are
 * written left of the rows and above the columns, smaller when the rows
 * are thin, and a value is written in its cell when it fits. The
 * `caption` under the grid says which way the values go, and a key under
 * it gives the five levels between the smallest and largest values. Each
 * cell has its names and value as hover text. New cells fade in.
 */
const heatmap: ChartFactory<Matrix, HeatmapOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const cells = plot.append("g").attr("class", "heat-cells");
  const rows = plot.append("g").attr("class", "matrix-rows");
  const columns = plot.append("g").attr("class", "matrix-columns");
  const caption = svg
    .append("text")
    .attr("class", "matrix-caption")
    .attr("text-anchor", "middle");
  const key = svg.append("g");
  const band = d3.scaleBand<number>().paddingInner(cellGap);

  let size: ChartSize = { width, height };
  let opts: HeatmapOptions = initial;
  let current: Matrix = { names: [], values: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: HeatmapOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
    caption.text(opts.caption);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Matrix, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);

    // The grid is the largest square that fits beside and under the names,
    // and above the caption; names shrink with thin rows, and the room
    // they take with them. A few rounds settle the size (as in
    // adjacencyMatrix.ts).
    const { names } = data;
    const count = Math.max(1, names.length);
    const longest = d3.max(names, textWidth) ?? 0;
    let fontSize = nameSize;
    let room = 0;
    let side = 0;
    for (let round = 0; round < 4; round++) {
      room = (longest * fontSize) / nameSize + nameGap;
      side = Math.max(
        0,
        Math.min(
          size.width - 2 * margin - room,
          size.height - 2 * margin - captionRoom - levelKeyRoom - room,
        ),
      );
      fontSize = Math.min(nameSize, (side / count) * nameFill);
    }
    const left = (size.width - side - room) / 2 + room;
    const top =
      (size.height - captionRoom - levelKeyRoom - side - room) / 2 + room;
    plot.attr("transform", `translate(${left},${top})`);
    caption
      .attr("x", left + side / 2)
      .attr("y", top + side + captionRoom - 3)
      .attr("display", names.length ? null : "none");
    band.domain(d3.range(names.length)).range([0, side]);
    const step = band.bandwidth();

    const all: Cell[] = names.flatMap((_, row) =>
      names.map((_, column) => ({
        row,
        column,
        value: data.values[row]?.[column] ?? 0,
      })),
    );
    const [lo = 0, hi = 1] = d3.extent(all, (c) => c.value);
    const level = d3
      .scaleQuantize<number>()
      .domain(lo === hi ? [lo, lo + 1] : [lo, hi])
      .range(d3.range(1, levelCount + 1));
    const format = valueFormat(opts.locale);

    // The key, under the caption and in the middle of the grid.
    const keyWidth = drawLevelKey(key, [format(lo), format(hi)]);
    key
      .attr("display", names.length ? null : "none")
      .attr(
        "transform",
        `translate(${left + (side - keyWidth) / 2},${
          top + side + captionRoom + levelKeyRoom / 2
        })`,
      );

    const cellKey = (c: Cell) => `${names[c.row]}→${names[c.column]}`;
    const at = (c: Cell) => `translate(${band(c.column)},${band(c.row)})`;

    const groups = cells
      .selectAll<SVGGElement, Cell>("g.heat-cell")
      .data(all, cellKey)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "heat-cell")
          .attr("transform", at);
        g.append("rect");
        g.append("text").attr("text-anchor", "middle").attr("dy", "0.35em");
        g.append("title");
        return g.call((s) => fadeIn(s, smooth, duration));
      })
      .attr("data-level", (c) => level(c.value))
      .classed("dark", (c) => level(c.value) >= darkLevel);
    groups
      .select("title")
      .text((c) => `${names[c.row]} → ${names[c.column]}: ${format(c.value)}`);
    animate(groups).attr("transform", at);
    animate(groups.select("rect")).attr("width", step).attr("height", step);
    // A value is written only where it fits its cell, at the value size,
    // shrinking with the names.
    const valueFont = (fontSize * valueSize) / nameSize;
    groups
      .select("text")
      .text((c) => format(c.value))
      .style("font-size", `${valueFont}px`)
      .attr("display", (c) =>
        textWidthAt(format(c.value), valueFont) <= step * nameFill
          ? null
          : "none",
      )
      .attr("x", step / 2)
      .attr("y", step / 2);

    // A row's name left of it; a column's name above it, written upward.
    const middle = (i: number) => band(i)! + step / 2;
    const rowNames = rows
      .selectAll<SVGTextElement, string>("text")
      .data(names, (n) => n)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "matrix-row")
          .attr("text-anchor", "end")
          .attr("dy", "0.35em")
          .attr("x", -nameGap)
          .attr("y", (_, i) => middle(i)),
      )
      .text((n) => n)
      .style("font-size", `${fontSize}px`);
    animate(rowNames).attr("y", (_, i) => middle(i));
    const columnAt = (_: string, i: number) =>
      `translate(${middle(i)},${-nameGap}) rotate(-90)`;
    const columnNames = columns
      .selectAll<SVGTextElement, string>("text")
      .data(names, (n) => n)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "matrix-column")
          .attr("dy", "0.35em")
          .attr("transform", columnAt),
      )
      .text((n) => n)
      .style("font-size", `${fontSize}px`);
    animate(columnNames).attr("transform", columnAt);
  }

  function update(data: Matrix, options?: HeatmapOptions) {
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

export default heatmap;
