// src/charts/forceGraph.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import type { Graph } from "./shapes";

type SimNode = d3.SimulationNodeDatum & { id: string };
type SimLink = d3.SimulationLinkDatum<SimNode> & { key: string };

/** Radius of a node's circle. */
const nodeRadius = 6;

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
  const centerX = d3.forceX<SimNode>().strength(0.08);
  const centerY = d3.forceY<SimNode>().strength(0.08);
  // forceSimulation starts a timer at once; it is stopped until update().
  const simulation = d3
    .forceSimulation<SimNode>()
    .stop()
    .force("charge", d3.forceManyBody().strength(-120))
    .force("link", link)
    .force("collide", d3.forceCollide(nodeRadius * 2))
    .force("x", centerX)
    .force("y", centerY)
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
    centerX.x(size.width / 2);
    centerY.y(size.height / 2);
  }

  /** Moves the elements to the nodes' current positions. */
  function draw() {
    const { margin } = opts;
    const clamp = (v: number | undefined, max: number) =>
      Math.max(margin, Math.min(max - margin, v ?? 0));
    for (const n of nodes) {
      n.x = clamp(n.x, size.width);
      n.y = clamp(n.y, size.height);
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
          .attr("x", nodeRadius + 3)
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

  // A new size moves the whole graph with its center; it is not laid out
  // again, so nothing jumps.
  function resize(next: ChartSize) {
    if (destroyed) return;
    const dx = (next.width - size.width) / 2;
    const dy = (next.height - size.height) / 2;
    size = next;
    for (const n of nodes) {
      n.x = (n.x ?? 0) + dx;
      n.y = (n.y ?? 0) + dy;
    }
    layout();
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
