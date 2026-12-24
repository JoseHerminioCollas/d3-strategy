// src/charts/graph/forceGraph.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import type { Graph } from "@charts/core/shapes";
import { nameSize, textWidth } from "@charts/core/labelParts";
import { type Box, placeLabels, textBox } from "@charts/core/labels";

type SimNode = d3.SimulationNodeDatum & { id: string };
type SimLink = d3.SimulationLinkDatum<SimNode> & { key: string };
/** Where a node's name is drawn, from its dot. */
type NamePlace = { x: number; y: number; anchor: "start" | "middle" | "end" };

/** Radius of a node's circle. */
const nodeRadius = 6;

/** How hard nodes are pulled toward the middle of the box. */
const centerPull = 0.08;

/**
 * Push between nodes, per unit of the box's area each node has, and per
 * link a node has on average, as links pull them together.
 */
const chargePerArea = 0.02;

/**
 * A link's length, as a share of the side of the square of the box's area
 * each node has, and the least it is, in px.
 */
const linkShare = 0.8;
const linkLengthMin = 40;

/** Nodes closer than this to the margin are pushed back in. */
const edgeGap = 15;

/** Least distance, up and down, between two names that would overlap. */
const lineHeight = (nameSize * 7) / 5;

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
 *
 * Names are written right of their dots while the graph moves. Once it
 * settles, each takes the first place round its dot (right, left, above,
 * below, then the corners) clear of the dots and the names already placed
 * (labels.ts), nodes with the most links first, shrinking if it must; a
 * name with no room is hidden, and its node's hover text still gives it.
 */
const forceGraph: ChartFactory<Graph> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const linkGroup = svg
    .append("g")
    .attr("class", "links")
    .attr("stroke", "currentcolor");
  const nodeGroup = svg.append("g").attr("class", "nodes");

  const link = d3.forceLink<SimNode, SimLink>().id((d) => d.id);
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
    .on("tick", draw)
    .on("end", placeNames);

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
    // The nodes spread to fill the box: in a larger box they push apart
    // harder and their links are longer, and they are pulled to the middle
    // less along its longer side. More links pull harder, so the push grows
    // with them.
    const { width: w, height: h } = size;
    centerX.x(w / 2).strength(centerPull * Math.min(1, h / w));
    centerY.y(h / 2).strength(centerPull * Math.min(1, w / h));
    const count = Math.max(1, nodes.length);
    const area = (w * h) / count;
    const linksPerNode = Math.max(1, link.links().length / count);
    charge.strength(-chargePerArea * area * linksPerNode);
    link.distance(Math.max(linkLengthMin, linkShare * Math.sqrt(area)));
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

  /** Each node's name: right of its dot, at its full size, until placed. */
  function resetNames() {
    nodeGroup
      .selectAll<SVGTextElement, SimNode>("g.node text")
      .attr("x", nodeRadius + nameGap)
      .attr("y", 0)
      .attr("text-anchor", "start")
      .style("font-size", null)
      .attr("display", null);
  }

  /** Places the names round the settled nodes (labels.ts). */
  function placeNames() {
    if (destroyed) return;
    const { margin } = opts;
    const links = new Map<string, number>();
    for (const l of link.links()) {
      for (const end of [l.source, l.target] as SimNode[])
        links.set(end.id, (links.get(end.id) ?? 0) + 1);
    }
    const order = [...nodes].sort(
      (a, b) => (links.get(b.id) ?? 0) - (links.get(a.id) ?? 0),
    );
    const dots: Box[] = nodes.map((n) => [
      (n.x ?? 0) - nodeRadius,
      (n.y ?? 0) - nodeRadius,
      (n.x ?? 0) + nodeRadius,
      (n.y ?? 0) + nodeRadius,
    ]);
    const off = nodeRadius + nameGap;
    const placed = placeLabels(
      order.map((n) => ({
        size: nameSize,
        places: (fs: number) =>
          (
            [
              { x: off, y: 0, anchor: "start" },
              { x: -off, y: 0, anchor: "end" },
              { x: 0, y: -off - fs / 2, anchor: "middle" },
              { x: 0, y: off + fs / 2, anchor: "middle" },
              { x: nodeRadius, y: -off - fs / 2, anchor: "start" },
              { x: nodeRadius, y: off + fs / 2, anchor: "start" },
              { x: -nodeRadius, y: -off - fs / 2, anchor: "end" },
              { x: -nodeRadius, y: off + fs / 2, anchor: "end" },
            ] as NamePlace[]
          ).map((place) => ({
            box: textBox(
              (n.x ?? 0) + place.x,
              (n.y ?? 0) + place.y,
              n.id,
              fs,
              place.anchor,
            ),
            place,
          })),
      })),
      {
        taken: dots,
        bounds: [margin, margin, size.width - margin, size.height - margin],
      },
    );
    const fit = new Map(order.map((n, i) => [n, placed[i]]));
    nodeGroup
      .selectAll<SVGTextElement, SimNode>("g.node text")
      .attr("x", (n) => fit.get(n)?.place.x ?? 0)
      .attr("y", (n) => fit.get(n)?.place.y ?? 0)
      .attr("text-anchor", (n) => fit.get(n)?.place.anchor ?? "start")
      .style("font-size", (n) => {
        const f = fit.get(n);
        return f && f.size < nameSize ? `${f.size}px` : null;
      })
      .attr("display", (n) => (fit.get(n) ? null : "none"));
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

    simulation.nodes(nodes);
    link.links(links);
    // The push between nodes depends on how many there are, and their links.
    layout();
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
        g.append("title").text((d) => d.id);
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
      placeNames();
      return;
    }
    laidOut = shape;

    if (animated && opts.duration > 0) {
      resetNames();
      simulation.alpha(1).restart();
    } else {
      simulation.stop().alpha(1).tick(staticTicks);
      draw();
      placeNames();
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
    placeNames();
  }

  function destroy() {
    destroyed = true;
    simulation.stop().on("tick", null).on("end", null);
    root.selectAll("*").interrupt();
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default forceGraph;
