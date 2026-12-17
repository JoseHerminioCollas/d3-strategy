// src/charts/arcDiagram.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import type { Graph, GraphLink, GraphNode } from "./shapes";
import { textWidth } from "./treeParts";

/** Radius of a node's dot. */
const dotRadius = 4;

/** Space between the line of dots and the names under it. */
const nameGap = 6;

const linkKey = (l: GraphLink) => `${l.source}→${l.target}`;

/**
 * The nodes as dots along a line, in the order given, with their names
 * written down from it, and each link as an arc above the line from its
 * source to its target. Arcs are flattened to fit the height. Links to
 * unknown ids are skipped. Each dot has its name and number of links as
 * hover text, each arc its two ends.
 */
const arcDiagram: ChartFactory<Graph> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const arcs = svg.append("g").attr("class", "arcs");
  const nodes = svg.append("g").attr("class", "arc-nodes");

  const x = d3.scalePoint<string>().padding(0.5);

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
    const { margin } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    x.range([margin, size.width - margin]);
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

    const ids = new Set(data.nodes.map((n) => n.id));
    const links = data.links.filter(
      (l) => ids.has(l.source) && ids.has(l.target) && l.source !== l.target,
    );
    const degree = d3.rollup(
      links.flatMap((l) => [l.source, l.target]),
      (v) => v.length,
      (id) => id,
    );
    x.domain(data.nodes.map((n) => n.id));

    // The line sits above the longest name; the arcs use the room above it.
    const longest = d3.max(data.nodes, (n) => textWidth(n.id)) ?? 0;
    const line = Math.max(margin, size.height - margin - longest - nameGap);
    const room = Math.max(0, line - margin);
    const widest =
      (d3.max(links, (l) => Math.abs(x(l.target)! - x(l.source)!)) ?? 0) / 2;
    const flatten = widest > room ? room / widest : 1;
    const arc = (l: GraphLink) => {
      const [a, b] = [x(l.source)!, x(l.target)!].sort((p, q) => p - q);
      const rx = (b - a) / 2;
      return `M${a},${line} A${rx},${rx * flatten} 0 0,1 ${b},${line}`;
    };

    const paths = arcs
      .selectAll<SVGPathElement, GraphLink>("path")
      .data(links, linkKey)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "arc")
          .attr("d", arc)
          .call((p) => p.append("title")),
      );
    paths.select("title").text((l) => `${l.source} → ${l.target}`);
    animate(paths).attr("d", arc);

    const at = (n: GraphNode) => `translate(${x(n.id)},${line})`;
    const groups = nodes
      .selectAll<SVGGElement, GraphNode>("g.arc-node")
      .data(data.nodes, (n) => n.id)
      .join((enter) => {
        const g = enter
          .append("g")
          .attr("class", "arc-node")
          .attr("transform", at);
        g.append("title");
        g.append("circle").attr("r", dotRadius);
        g.append("text")
          .attr("transform", `translate(0,${nameGap}) rotate(90)`)
          .attr("dy", "0.35em");
        return g;
      });
    groups
      .select("title")
      .text((n) => `${n.id}: ${degree.get(n.id) ?? 0} links`);
    groups.select("text").text((n) => n.id);
    animate(groups).attr("transform", at);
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

export default arcDiagram;
