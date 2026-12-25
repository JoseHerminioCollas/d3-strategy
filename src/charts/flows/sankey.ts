// src/charts/flows/sankey.ts
import * as d3 from "d3";
import {
  sankey as d3Sankey,
  sankeyLinkHorizontal,
  type SankeyLink,
  type SankeyNode,
} from "d3-sankey";
import { nameLabels } from "@charts/core/nameLabels";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { drawUnit } from "@charts/core/unit";
import { valueFormat } from "@charts/core/format";
import {
  lineHeight,
  minTextSize,
  nameSize,
  seriesColor,
  spreadApart,
  textWidthAt,
  withUnit,
} from "@charts/core/labelParts";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import type { FlowLink, FlowNode, Flows } from "@charts/core/shapes";

/** The width of a node's bar. */
const nodeWidth = 12;

/** The least space between two nodes in a column. */
const nodePadding = 10;

/** Space between a node and its name. */
const nameGap = 6;

/** The least space between two names in a column: one line of text. */
const nameStep = lineHeight();

type Node = SankeyNode<FlowNode, FlowLink>;
type Link = SankeyLink<FlowNode, FlowLink>;

/** A node's name, where it is written: beside its bar, toward the middle. */
type Name = { node: Node; y: number };

/**
 * Amounts flowing from left to right as bands whose width is the amount,
 * between nodes drawn as bars as tall as all that flows through them
 * (d3-sankey). Nodes keep the order of the data in each column; a node
 * where flows start takes a color from the series palette, and its bands
 * take its color. Each node's name and total are written beside its bar,
 * toward the middle of the chart, moved apart where they would touch, and
 * written smaller where two columns of them would meet in the middle.
 * Every band and node has its names and amount as hover text; hovering a
 * band fades the others. Amounts that change move the bars and bands;
 * new ones fade in.
 */
const sankey: ChartFactory<Flows, ChartOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const bands = svg.append("g").attr("class", "flow-links");
  const bars = svg.append("g").attr("class", "flow-nodes");
  const names = svg.append("g").attr("class", "flow-names");
  const layout = d3Sankey<FlowNode, FlowLink>()
    .nodeId((n) => n.id)
    .nodeWidth(nodeWidth)
    .nodePadding(nodePadding)
    // Keep the data's order in each column, so the largest can come first.
    .nodeSort(null as unknown as undefined);
  const band = sankeyLinkHorizontal<FlowNode, FlowLink>();

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Flows = { nodes: [], links: [] };
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function frame() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: Flows, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const animate = animator(smooth, duration);

    // d3-sankey writes its layout into the objects it is given: copies.
    let nodes: Node[] = [];
    let links: Link[] = [];
    if (data.nodes.length) {
      layout.extent([
        [margin, margin],
        [
          Math.max(margin + nodeWidth, size.width - margin),
          Math.max(margin + 1, size.height - margin),
        ],
      ]);
      ({ nodes, links } = layout({
        nodes: data.nodes.map((n) => ({ ...n })),
        links: data.links.map((l) => ({ ...l })),
      }));
    }

    // Nodes where flows start are colored in order; their bands follow.
    const starts = nodes.filter((n) => !n.targetLinks?.length);
    const color = new Map(starts.map((n, i) => [n.id, seriesColor(i)]));
    const format = valueFormat(opts.locale);
    const unit = withUnit(data);
    const amount = (v: number | undefined) => `${format(v ?? 0)}${unit}`;
    const idOf = (n: Link["source"]) => (n as Node).id;

    const paths = bands
      .selectAll<SVGPathElement, Link>("path.flow-link")
      .data(links, (l) => `${idOf(l.source)}→${idOf(l.target)}`)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "flow-link")
          .attr("d", band)
          .attr("stroke-width", (l) => Math.max(1, l.width ?? 0))
          .call((s) => s.append("title"))
          .call((s) => fadeIn(s, smooth, duration)),
      )
      .attr("data-series", (l) => color.get(idOf(l.source)) ?? null);
    paths
      .select("title")
      .text((l) => `${idOf(l.source)} → ${idOf(l.target)}: ${amount(l.value)}`);
    animate(paths)
      .attr("d", band)
      .attr("stroke-width", (l) => Math.max(1, l.width ?? 0));

    const at = (n: Node) => `translate(${n.x0},${n.y0})`;
    const rects = bars
      .selectAll<SVGRectElement, Node>("rect.flow-node")
      .data(nodes, (n) => n.id)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "flow-node")
          .attr("transform", at)
          .attr("width", nodeWidth)
          .attr("height", (n) => (n.y1 ?? 0) - (n.y0 ?? 0))
          .call((s) => s.append("title"))
          .call((s) => fadeIn(s, smooth, duration)),
      )
      .attr("data-series", (n) => color.get(n.id) ?? null);
    rects.select("title").text((n) => `${n.id}: ${amount(n.value)}`);
    animate(rects)
      .attr("transform", at)
      .attr("width", nodeWidth)
      .attr("height", (n) => Math.max(1, (n.y1 ?? 0) - (n.y0 ?? 0)));

    // Names go beside the bar toward the middle; in each column they are
    // moved apart so that none touch.
    const middle = size.width / 2;
    const left = (n: Node) => (n.x0 ?? 0) < middle;
    const nameOf = (n: Node) => `${n.id} ${format(n.value ?? 0)}`;
    const columns = d3.groups(nodes, (n) => n.x0).map(([, c]) => c);
    // Two columns of names share the room between their bars.
    const fits = (fontSize: number) => {
      const taken = d3.sum(
        columns,
        (c) =>
          nameGap + (d3.max(c, (n) => textWidthAt(nameOf(n), fontSize)) ?? 0),
      );
      return taken <= size.width - 2 * (margin + nodeWidth);
    };
    let fontSize = nameSize;
    if (columns.length === 2)
      while (fontSize > minTextSize && !fits(fontSize))
        fontSize = Math.max(minTextSize, fontSize - 1);
    const placed: Name[] = [];
    for (const column of columns) {
      placed.push(
        ...spreadApart(
          column.map((node) => ({
            node,
            y: ((node.y0 ?? 0) + (node.y1 ?? 0)) / 2,
          })),
          margin + nameStep / 2,
          size.height - margin - nameStep / 2,
          nameStep,
        ),
      );
    }
    const nameAt = ({ node, y }: Name) =>
      `translate(${left(node) ? (node.x1 ?? 0) + nameGap : (node.x0 ?? 0) - nameGap},${y})`;
    const texts = nameLabels<Name>(
      names,
      placed,
      (p) => p.node.id,
      (p) => `${p.node.id}: ${amount(p.node.value)}`,
      (t) =>
        t
          .attr("class", "flow-name")
          .attr("dy", "0.35em")
          .attr("transform", nameAt)
          .call((s) => fadeIn(s, smooth, duration)),
    )
      .attr("text-anchor", (p) => (left(p.node) ? "start" : "end"))
      .style("font-size", `${fontSize}px`)
      .text((p) => nameOf(p.node));
    // The unit on a line under the largest amount where flows start, whose
    // bar has the room.
    const largest = d3.greatest(starts, (n) => n.value ?? 0);
    animate(texts).attr("transform", nameAt);
    const unitAt = placed.filter((p) => data.unit && p.node === largest);
    const units = names
      .selectAll<SVGGElement, Name>("g.flow-unit")
      .data(unitAt)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "flow-unit")
          .attr("transform", nameAt)
          .call((s) => fadeIn(s, smooth, duration)),
      );
    drawUnit(units, data.unit, [0, 1.6 * fontSize], "start", fontSize);
    animate(units).attr("transform", nameAt);
  }

  function update(data: Flows, options?: ChartOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      frame();
    }
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt().interrupt(fadeName);
    frame();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  frame();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default sankey;
