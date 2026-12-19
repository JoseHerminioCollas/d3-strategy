// src/charts/graph/adjacencyMatrix.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { Graph, GraphLink, GraphNode } from "@charts/shapes";
import { textWidth } from "@charts/labelParts";

/** Space between a name and the grid. */
const nameGap = 4;

/** Space between neighboring cells, as a fraction of a cell. */
const cellGap = 0.1;

/** The size of the names, in px, when the rows have room for it. */
const nameSize = 10;

/** Names are at most this share of a row's height. */
const nameFill = 0.9;

/** Room under the grid for the caption. */
const captionRoom = 16;

type AdjacencyMatrixOptions = ChartOptions & {
  /**
   * Written under the grid to say which way the links go, such as "Each
   * row imports the columns marked".
   */
  caption: string;
};

const linkKey = (l: GraphLink) => `${l.source}→${l.target}`;

/**
 * The graph as a grid: a row and a column for each node, in the order
 * given, and a filled cell where the row's node links to the column's. The
 * grid is the largest square that fits. Names are written left of the rows
 * and above the columns, smaller when the rows are too thin for them, and
 * the `caption` under the grid says which way the links go. Links to
 * unknown ids are skipped. Each cell has its link as hover text.
 */
const adjacencyMatrix: ChartFactory<Graph, AdjacencyMatrixOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const grid = plot.append("rect").attr("class", "matrix-grid");
  const cells = plot.append("g").attr("class", "matrix-cells");
  const rows = plot.append("g").attr("class", "matrix-rows");
  const columns = plot.append("g").attr("class", "matrix-columns");
  const caption = svg
    .append("text")
    .attr("class", "matrix-caption")
    .attr("text-anchor", "middle");

  // Columns are the links' targets, rows their sources.
  const column = d3.scaleBand<string>().paddingInner(cellGap);
  const row = d3.scaleBand<string>().paddingInner(cellGap);

  let size: ChartSize = { width, height };
  let opts: AdjacencyMatrixOptions = initial;
  let current: Graph = { nodes: [], links: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: AdjacencyMatrixOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
    caption.text(opts.caption);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Graph, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    // See histogram.ts: one code path for transitions and immediate updates.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    const known = new Set(data.nodes.map((n) => n.id));
    const links = data.links.filter(
      (l) => known.has(l.source) && known.has(l.target),
    );

    // The grid is the largest square that fits beside and under the names,
    // and above the caption. Names are written at nameSize, or smaller when
    // the rows are thinner, and the room they take shrinks with them; a few
    // rounds settle the size.
    const ids = data.nodes.map((n) => n.id);
    const count = Math.max(1, ids.length);
    const longest = d3.max(ids, textWidth) ?? 0;
    let fontSize = nameSize;
    let names = 0;
    let side = 0;
    for (let round = 0; round < 4; round++) {
      names = (longest * fontSize) / nameSize + nameGap;
      side = Math.max(
        0,
        Math.min(
          size.width - 2 * margin - names,
          size.height - 2 * margin - captionRoom - names,
        ),
      );
      fontSize = Math.min(nameSize, (side / count) * nameFill);
    }
    // Centred in the room left over.
    const left = (size.width - side - names) / 2 + names;
    const top = (size.height - captionRoom - side - names) / 2 + names;
    plot.attr("transform", `translate(${left},${top})`);
    // The caption sits under the grid, centred on it, when there is a grid.
    caption
      .attr("x", left + side / 2)
      .attr("y", top + side + captionRoom - 3)
      .attr("display", ids.length ? null : "none");
    column.domain(ids).range([0, side]);
    row.domain(ids).range([0, side]);

    grid
      .attr("width", ids.length ? side : 0)
      .attr("height", ids.length ? side : 0);

    const place = (l: GraphLink) =>
      `translate(${column(l.target)},${row(l.source)})`;
    const squares = cells
      .selectAll<SVGRectElement, GraphLink>("rect")
      .data(links, linkKey)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "matrix-cell")
          .attr("transform", place)
          .call((r) => r.append("title")),
      );
    squares.select("title").text((l) => `${l.source} → ${l.target}`);
    animate(squares)
      .attr("transform", place)
      .attr("width", column.bandwidth())
      .attr("height", row.bandwidth());

    // A row's name left of it; a column's name above it, written upward.
    const rowMiddle = (n: GraphNode) => row(n.id)! + row.bandwidth() / 2;
    const columnMiddle = (n: GraphNode) =>
      column(n.id)! + column.bandwidth() / 2;
    const columnAt = (n: GraphNode) =>
      `translate(${columnMiddle(n)},${-nameGap}) rotate(-90)`;
    const rowNames = rows
      .selectAll<SVGTextElement, GraphNode>("text")
      .data(data.nodes, (n) => n.id)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "matrix-row")
          .attr("text-anchor", "end")
          .attr("dy", "0.35em")
          .attr("x", -nameGap)
          .attr("y", rowMiddle),
      )
      .text((n) => n.id)
      .style("font-size", `${fontSize}px`);
    animate(rowNames).attr("y", rowMiddle);
    const columnNames = columns
      .selectAll<SVGTextElement, GraphNode>("text")
      .data(data.nodes, (n) => n.id)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "matrix-column")
          .attr("dy", "0.35em")
          .attr("transform", columnAt),
      )
      .text((n) => n.id)
      .style("font-size", `${fontSize}px`);
    animate(columnNames).attr("transform", columnAt);
  }

  function update(data: Graph, options?: AdjacencyMatrixOptions) {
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

export default adjacencyMatrix;
