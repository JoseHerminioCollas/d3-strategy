// src/charts/hierarchy/hierarchyMap.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/contract";
import {
  hierarchyLayout,
  type Bounds,
  type Group,
  type HierarchyLayoutOptions,
  type Placed,
} from "./hierarchyLayout";
import type { TreeNode } from "@charts/shapes";

type HierarchyMapOptions = ChartOptions &
  HierarchyLayoutOptions & {
    /**
     * Whether the chart's height follows the map (CONTRACT.md rule 10). When
     * true, the map fills the width and the `viewBox` takes the map's own
     * height, so the chart has the map's shape and the host's height is not
     * used. When false, the map is fitted inside the host's width and height.
     */
    fitHeight: boolean;
    /** Extra space above and below the map, added to `margin`. */
    paddingY: number;
  };

/** Sets a list link's target, hover text and label from its node. */
const linkTo = <P extends d3.BaseType, PD>(
  a: d3.Selection<HTMLAnchorElement, TreeNode, P, PD>,
) =>
  a
    .attr("href", (d) => d.href ?? null)
    .attr("title", (d) => d.description ?? null)
    .text((d) => d.name);

/**
 * A two-sided mind map of a tree of any depth. The root sits on top,
 * centred; its children are split between the right and the left, with
 * about as many leaves on each side, and each level under them is a column
 * further out. A node with children is a pill, one without a dot. Every
 * column is only as wide as its longest label, measured with the `measure`
 * option, and long pill labels wrap onto two lines.
 *
 * Every node with an `href` is a link, and its `description` is its hover
 * text. Hovering one of the root's children, or anything under it, tints
 * the box behind them. New nodes and links fade in where they belong; nodes that stay move to
 * their new places.
 *
 * The map is laid out in its own units and scaled to fit inside the
 * margin. With `fitHeight` it fills the width and the chart's height
 * follows it; otherwise it fits the host's width and height.
 *
 * The same tree is also drawn as nested lists of links (`nav.tree-list`).
 * The stylesheet shows one or the other by the chart's width (chart.css);
 * the chart itself never measures the page (rule 10).
 *
 * Nodes are matched by their names on the path from the root, so sibling
 * names must be unique.
 */
const hierarchyMap: ChartFactory<TreeNode, HierarchyMapOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3
    .create("div")
    .attr("class", "chart hierarchy-map")
    .attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g").attr("class", "map");
  // Each of the root's children is a group with its box, links and the
  // nodes under it, so hovering
  // anywhere in it tints its box (chart.css). The root is drawn on top.
  const branchLayer = plot.append("g").attr("class", "branches");
  const rootLayer = plot.append("g").attr("class", "root-node");
  const list = root.append("nav").attr("class", "tree-list");

  let size: ChartSize = { width, height };
  let opts: HierarchyMapOptions = initial;
  let current: TreeNode = { name: "" };
  let destroyed = false;
  /** Whether the last render drew anything; a first drawing fades in. */
  let drawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: HierarchyMapOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  /** The `viewBox` height: the host's, or the map's when it follows the map. */
  let viewHeight = height;

  function layout() {
    if (!(opts.fitHeight && drawn)) viewHeight = size.height;
    svg.attr("viewBox", [0, 0, size.width, viewHeight]);
  }

  /** Scales the map's bounds to fit the size, inside the margin, centred. */
  /**
   * Scales the map's bounds to fit inside the margin, centred, and gives
   * the `viewBox` height: with `fitHeight`, the map fills the width and the
   * height is the map's own.
   */
  function fit({ left, right, top, bottom }: Bounds) {
    const { margin, fitHeight, paddingY } = opts;
    /** Space above and below the map. */
    const marginY = margin + paddingY;
    const w = left + right;
    const h = bottom - top;
    const availW = Math.max(0, size.width - 2 * margin);
    if (!(w > 0 && h > 0)) {
      return {
        transform: `translate(${margin},${marginY})`,
        height: size.height,
      };
    }
    if (fitHeight) {
      const k = availW / w;
      return {
        transform: `translate(${margin + left * k},${marginY - top * k}) scale(${k})`,
        height: h * k + 2 * marginY,
      };
    }
    const availH = Math.max(0, size.height - 2 * marginY);
    const k = Math.min(availW / w, availH / h);
    const tx = margin + (availW - w * k) / 2 + left * k;
    const ty = marginY + (availH - h * k) / 2 - top * k;
    return {
      transform: `translate(${tx},${ty}) scale(${k})`,
      height: size.height,
    };
  }

  function render(data: TreeNode, animated: boolean) {
    current = data;
    const { duration } = opts;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    const layout = hierarchyLayout(data, opts);
    // A map drawn on an empty chart is placed at once and fades in; a map
    // that changes moves to its new place.
    const fitted = fit(layout.bounds);
    viewHeight = fitted.height;
    (drawn ? animate(plot) : plot).attr("transform", fitted.transform);
    (drawn ? animate(svg) : svg).attr("viewBox", [
      0,
      0,
      size.width,
      viewHeight,
    ]);
    drawn = layout.groups.length > 0 || layout.root !== undefined;
    const position = (d: Placed) => `translate(${d.x},${d.y})`;

    /** Joins the nodes `nodes` gives for each parent's datum. */
    const drawNodes = <PD, PE extends d3.BaseType, PPD>(
      parent: d3.Selection<SVGGElement, PD, PE, PPD>,
      nodes: (d: PD) => Placed[],
    ) => {
      const marks = parent
        .selectAll<SVGAElement, Placed>("a.node")
        .data(nodes, (d) => d.key)
        .join((enter) => {
          const a = enter
            .append("a")
            .attr("class", (d) => `node node-${d.kind}`)
            .attr("transform", position)
            .attr("opacity", 0);
          a.append("title");
          a.each(function (d) {
            d3.select(this).append(d.kind === "leaf" ? "circle" : "rect");
          });
          a.append("text");
          return a;
        });

      marks.attr("href", (d) => d.node.href ?? null);
      marks.select("title").text((d) => d.node.description ?? d.node.name);
      animate(marks).attr("transform", position).attr("opacity", 1);
      marks
        .select<SVGRectElement>("rect")
        .attr("x", (d) => -d.width / 2)
        .attr("y", (d) => -d.height / 2)
        .attr("width", (d) => d.width)
        .attr("height", (d) => d.height)
        .attr("rx", (d) => d.height / 2);
      marks.select("circle").attr("r", (d) => d.fontSize * 0.22);
      marks
        .select("text")
        .attr("font-size", (d) => d.fontSize)
        .attr("text-anchor", (d) =>
          d.kind !== "leaf" ? "middle" : d.side === 1 ? "start" : "end",
        )
        .selectAll("tspan")
        .data((d) =>
          d.lines.map((line) => ({
            ...line,
            x: d.kind === "leaf" ? d.side * d.fontSize * 0.5 : 0,
          })),
        )
        .join("tspan")
        .attr("x", (d) => d.x)
        .attr("y", (d) => d.y)
        .attr("dominant-baseline", "central")
        .text((d) => d.text);
    };

    const branchGroups = branchLayer
      .selectAll<SVGGElement, Group>("g.branch")
      .data(layout.groups, (d) => d.key)
      .join((enter) => {
        const g = enter.append("g").attr("class", "branch");
        g.append("rect").attr("class", "box");
        g.append("g")
          .attr("class", "links")
          .attr("fill", "none")
          .attr("stroke", "currentcolor");
        g.append("g").attr("class", "nodes");
        return g;
      });
    animate(branchGroups.select<SVGRectElement>("rect.box"))
      .attr("x", (d) => d.box.x)
      .attr("y", (d) => d.box.y)
      .attr("width", (d) => d.box.width)
      .attr("height", (d) => d.box.height)
      .attr("rx", (d) => d.box.rx);

    const links = branchGroups
      .select<SVGGElement>("g.links")
      .selectAll<SVGPathElement, Placed>("path.link")
      .data(
        (d) => d.nodes,
        (d) => d.key,
      )
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "link")
          .attr("d", (d) => d.path!)
          .attr("opacity", 0),
      );
    animate(links)
      .attr("d", (d) => d.path!)
      .attr("opacity", 1);

    drawNodes(branchGroups.select<SVGGElement>("g.nodes"), (d) => d.nodes);
    drawNodes(rootLayer, () => (layout.root ? [layout.root] : []));

    // The same tree as nested lists.
    const shown = layout.root ? [data] : [];
    list
      .selectAll("p.tree-root")
      .data(shown)
      .join((enter) => enter.append("p").attr("class", "tree-root"))
      .selectAll<HTMLAnchorElement, TreeNode>("a")
      .data((d) => [d])
      .join("a")
      .call(linkTo);
    const branchItems = list
      .selectAll("ul.tree-branches")
      .data(shown.filter((d) => d.children?.length))
      .join((enter) => enter.append("ul").attr("class", "tree-branches"))
      .selectAll<HTMLLIElement, TreeNode>("li")
      .data(
        (d) => d.children ?? [],
        (d) => d.name,
      )
      .join((enter) => {
        const li = enter.append("li");
        li.append("a");
        return li;
      });
    branchItems.select<HTMLAnchorElement>("a").call(linkTo);
    // Each item's children in a list inside it, to any depth.
    branchItems.each(function nest(d) {
      const items = d3
        .select(this)
        .selectChildren<HTMLUListElement, TreeNode>("ul.tree-leaves")
        .data(d.children?.length ? [d] : [])
        .join((enter) => enter.append("ul").attr("class", "tree-leaves"))
        .selectChildren<HTMLLIElement, TreeNode>("li")
        .data(
          (p) => p.children ?? [],
          (c) => c.name,
        )
        .join((enter) => {
          const li = enter.append("li");
          li.append("a");
          return li;
        });
      items.select<HTMLAnchorElement>("a").call(linkTo);
      items.each(nest);
    });
  }

  function update(data: TreeNode, options?: HierarchyMapOptions) {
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

export default hierarchyMap;
