// src/charts/graph/adjacencyMatrix.ts
import * as d3 from "d3";
import { nameLabels } from "@charts/core/nameLabels";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import type { Graph, GraphLink, GraphNode } from "@charts/core/shapes";
import { nameSize, textWidth } from "@charts/core/labelParts";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";

/** Space between a name and the grid. */
const nameGap = 4;

/** Space between neighboring cells, as a fraction of a cell. */
const cellGap = 0.1;

/** Names are at most this share of a row's height. */
const nameFill = 0.9;

const linkKey = (l: GraphLink) => `${l.source}→${l.target}`;

/**
 * The graph as a grid: a row and a column for each node, in the order
 * given, and a filled cell where the row's node links to the column's. The
 * grid is the largest square that fits. Names are written left of the rows
 * and above the columns, smaller when the rows are too thin for them.
 * Links to unknown ids are skipped. Each cell has its link as hover text,
 * and each name its links. What a link means is for the host to say.
 */
const adjacencyMatrix: ChartFactory<Graph> = ({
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

  // Columns are the links' targets, rows their sources.
  const column = d3.scaleBand<string>().paddingInner(cellGap);
  const row = d3.scaleBand<string>().paddingInner(cellGap);

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Graph = { nodes: [], links: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Graph, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

    const known = new Set(data.nodes.map((n) => n.id));
    const links = data.links.filter(
      (l) => known.has(l.source) && known.has(l.target),
    );

    // The grid is the largest square that fits beside and under the names.
    // Names are written at nameSize, or smaller when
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
          size.height - 2 * margin - names,
        ),
      );
      fontSize = Math.min(nameSize, (side / count) * nameFill);
    }
    // Centred in the room left over.
    const left = (size.width - side - names) / 2 + names;
    const top = (size.height - side - names) / 2 + names;
    plot.attr("transform", `translate(${left},${top})`);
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
          .call((r) => r.append("title"))
          .call(fade),
      );
    squares.select("title").text((l) => `${l.source} → ${l.target}`);
    animate(squares)
      .attr("transform", place)
      .attr("width", column.bandwidth())
      .attr("height", row.bandwidth());

    // A name's hover text: the names it links to, and those that link to it.
    const to = d3.group(links, (l) => l.source);
    const from = d3.group(links, (l) => l.target);
    const hover = ({ id }: GraphNode) =>
      [
        id,
        to.has(id) &&
          `→ ${to
            .get(id)!
            .map((l) => l.target)
            .join(", ")}`,
        from.has(id) &&
          `← ${from
            .get(id)!
            .map((l) => l.source)
            .join(", ")}`,
      ]
        .filter(Boolean)
        .join("\n");
    // A row's name left of it; a column's name above it, written upward.
    const rowMiddle = (n: GraphNode) => row(n.id)! + row.bandwidth() / 2;
    const columnMiddle = (n: GraphNode) =>
      column(n.id)! + column.bandwidth() / 2;
    const columnAt = (n: GraphNode) =>
      `translate(${columnMiddle(n)},${-nameGap}) rotate(-90)`;
    const rowNames = nameLabels<GraphNode>(
      rows,
      data.nodes,
      (n) => n.id,
      hover,
      (t) =>
        t
          .attr("class", "matrix-row")
          .attr("text-anchor", "end")
          .attr("dy", "0.35em")
          .attr("x", -nameGap)
          .attr("y", rowMiddle),
    )
      .text((n) => n.id)
      .style("font-size", `${fontSize}px`);
    animate(rowNames).attr("y", rowMiddle);
    const columnNames = nameLabels<GraphNode>(
      columns,
      data.nodes,
      (n) => n.id,
      hover,
      (t) =>
        t
          .attr("class", "matrix-column")
          .attr("dy", "0.35em")
          .attr("transform", columnAt),
    )
      .text((n) => n.id)
      .style("font-size", `${fontSize}px`);
    animate(columnNames).attr("transform", columnAt);
  }

  function update(data: Graph, options?: ChartOptions) {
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

export default adjacencyMatrix;
