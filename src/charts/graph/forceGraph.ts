// src/charts/graph/forceGraph.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import type { Graph } from "@charts/shapes";
import { labelSize, textWidth } from "@charts/labelParts";

type SimNode = d3.SimulationNodeDatum & { id: string };
type SimLink = d3.SimulationLinkDatum<SimNode> & { key: string };

/** Radius of a node's circle. */
const nodeRadius = 6;

/** How hard nodes are pulled toward the middle of the box. */
const centerPull = 0.08;

/** Push between nodes, per unit of the box's area each node has. */
const chargePerArea = 0.02;

/** Nodes closer than this to the margin are pushed back in. */
const edgeGap = 15;

/** Least distance, up and down, between two names that would overlap. */
const lineHeight = (labelSize * 7) / 5;

/** Space between a node's dot and its name. */
const nameGap = 3;

/** How much a resize stirs the layout before it settles again. */
const settleAlpha = 0.3;

/** Ticks run at once when the layout is not animated. */
const staticTicks = 300;

/**
 * A force-directed graph: a circle and a name for each node, a line for
 * each link. The simulation moves the nodes' own elements on every tick;
 * nothing outside the chart re-renders. Links to unknown ids are skipped.
 *
 * With `duration` 0, the layout is computed at once and drawn in its final
 * state (rule 12). Otherwise the simulation runs and the graph settles
 * visibly. `destroy()` stops the simulation (rule 8).
 */
const forceGraph: ChartFactory<Graph> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const linkGroup = svg
    .append("g")
    .attr("class", "links")
    .attr("stroke", "currentcolor");
  const nodeGroup = svg.append("g").attr("class", "nodes");

  const link = d3
    .forceLink<SimNode, SimLink>()
    .id((d) => d.id)
    .distance(40);
  const centerX = d3.forceX<SimNode>();
  const centerY = d3.forceY<SimNode>();
  const charge = d3.forceManyBody<SimNode>();
  // forceSimulation starts a timer at once; it is stopped until update().
  const simulation = d3
    .forceSimulation<SimNode>()
    .stop()
    .force("charge", charge)
    .force("link", link)
    .force("collide", d3.forceCollide(nodeRadius * 2))
    .force("x", centerX)
    .force("y", centerY)
    .force("labels", labelGap)
    .force("edges", edgeRoom)
    .on("tick", draw);

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let nodes: SimNode[] = [];
  /** The node ids and links last laid out, to skip an unchanged graph. */
  let laidOut = "";
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    // The nodes spread to fill the box: they push apart harder in a larger
    // box, and are pulled to the middle less along its longer side.
    const { width: w, height: h } = size;
    centerX.x(w / 2).strength(centerPull * Math.min(1, h / w));
    centerY.y(h / 2).strength(centerPull * Math.min(1, w / h));
    charge.strength(-chargePerArea * ((w * h) / Math.max(1, nodes.length)));
  }

  /**
   * Pushes nodes near an edge of the box back in, before they reach it,
   * so they are not pressed flat against the margin.
   */
  function edgeRoom(alpha: number) {
    const { margin } = opts;
    const room = margin + edgeGap;
    for (const n of nodes) {
      const x = n.x ?? 0;
      const y = n.y ?? 0;
      const right = x + nodeRadius + nameGap + textWidth(n.id);
      n.vx =
        (n.vx ?? 0) +
        Math.max(0, room - x) * alpha -
        Math.max(0, right - (size.width - room)) * alpha;
      n.vy =
        (n.vy ?? 0) +
        Math.max(0, room - y) * alpha -
        Math.max(0, y - (size.height - room)) * alpha;
    }
  }

  /**
   * Pushes apart, up and down, two nodes whose names would overlap: on
   * about the same line, with the dot-and-name spans meeting.
   */
  function labelGap(alpha: number) {
    const span = (n: SimNode) => [
      (n.x ?? 0) - nodeRadius,
      (n.x ?? 0) + nodeRadius + nameGap + textWidth(n.id),
    ];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dy = (b.y ?? 0) - (a.y ?? 0);
        if (Math.abs(dy) >= lineHeight) continue;
        const [aLeft, aRight] = span(a);
        const [bLeft, bRight] = span(b);
        if (aLeft >= bRight || bLeft >= aRight) continue;
        const push = (lineHeight - Math.abs(dy)) * alpha;
        const way = dy < 0 ? -1 : 1;
        a.vy = (a.vy ?? 0) - way * push;
        b.vy = (b.vy ?? 0) + way * push;
      }
    }
  }

  /** Moves the elements to the nodes' current positions. */
  function draw() {
    const { margin } = opts;
    // A node's dot and name stay inside the margin: the dot on every side,
    // the name to its right.
    const clamp = (v: number | undefined, lo: number, hi: number) =>
      Math.max(lo, Math.min(hi, v ?? 0));
    for (const n of nodes) {
      n.x = clamp(
        n.x,
        margin + nodeRadius,
        size.width - margin - nodeRadius - nameGap - textWidth(n.id),
      );
      n.y = clamp(n.y, margin + nodeRadius, size.height - margin - nodeRadius);
    }
    nodeGroup
      .selectAll<SVGGElement, SimNode>("g.node")
      .attr("transform", (d) => `translate(${d.x},${d.y})`);
    linkGroup
      .selectAll<SVGLineElement, SimLink>("line")
      .attr("x1", (d) => (d.source as SimNode).x ?? 0)
      .attr("y1", (d) => (d.source as SimNode).y ?? 0)
      .attr("x2", (d) => (d.target as SimNode).x ?? 0)
      .attr("y2", (d) => (d.target as SimNode).y ?? 0);
  }

  function render(data: Graph, animated: boolean) {
    // Nodes that stay keep their simulation objects, and so their places.
    const previous = new Map(nodes.map((n) => [n.id, n]));
    nodes = data.nodes.map((n) => previous.get(n.id) ?? { id: n.id });
    const ids = new Set(nodes.map((n) => n.id));
    const links: SimLink[] = data.links
      .filter((l) => ids.has(l.source) && ids.has(l.target))
      .map((l) => ({ ...l, key: `${l.source}→${l.target}` }));

    // The push between nodes depends on how many there are.
    layout();
    simulation.nodes(nodes);
    link.links(links);
    // New nodes start near the center rather than at the origin.
    for (const n of nodes) {
      if (!previous.has(n.id)) {
        n.x = (n.x ?? 0) + size.width / 2;
        n.y = (n.y ?? 0) + size.height / 2;
      }
    }

    linkGroup
      .selectAll<SVGLineElement, SimLink>("line")
      .data(links, (d) => d.key)
      .join((enter) => enter.append("line").attr("class", "link"));

    nodeGroup
      .selectAll<SVGGElement, SimNode>("g.node")
      .data(nodes, (d) => d.id)
      .join((enter) => {
        const g = enter.append("g").attr("class", "node");
        g.append("circle").attr("r", nodeRadius).attr("fill", "currentcolor");
        g.append("text")
          .attr("x", nodeRadius + nameGap)
          .attr("dy", "0.35em")
          .text((d) => d.id);
        return g;
      });

    // Rule 3: the same graph again changes nothing, so it is not laid out.
    const shape = JSON.stringify([[...ids], links.map((l) => l.key)]);
    if (shape === laidOut) {
      draw();
      return;
    }
    laidOut = shape;

    if (animated && opts.duration > 0) {
      simulation.alpha(1).restart();
    } else {
      simulation.stop().alpha(1).tick(staticTicks);
      draw();
    }
  }

  function update(data: Graph, options?: ChartOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      layout();
    }
    render(data, true);
  }

  // A new size stretches the graph to the new box, keeping every node's
  // place relative to the others, then lets it settle a little, without
  // animation, so the forces fit the new shape: nothing jumps, and a
  // smaller box does not pin nodes to its edges.
  function resize(next: ChartSize) {
    if (destroyed) return;
    const kx = next.width / Math.max(1, size.width);
    const ky = next.height / Math.max(1, size.height);
    for (const n of nodes) {
      n.x = ((n.x ?? 0) - size.width / 2) * kx + next.width / 2;
      n.y = ((n.y ?? 0) - size.height / 2) * ky + next.height / 2;
    }
    size = next;
    layout();
    simulation.stop().alpha(settleAlpha).tick(staticTicks);
    draw();
  }

  function destroy() {
    destroyed = true;
    simulation.stop().on("tick", null);
    root.selectAll("*").interrupt();
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default forceGraph;
