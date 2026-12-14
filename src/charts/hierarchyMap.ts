// src/charts/hierarchyMap.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "./contract";
import type { TreeNode } from "./shapes";

type HierarchyMapOptions = ChartOptions & {
  /**
   * Font size of the branch and leaf labels, in the map's own units; the
   * root's is 1.25 times larger. Every gap in the layout scales with it.
   */
  fontSize: number;
  /** Branch labels wider than this, in em, wrap onto two lines. */
  wrapWidth: number;
  /**
   * The width of `text` at `fontSize`. The chart never measures the page
   * (rule 10), so the host supplies this: an estimate, or widths from the
   * font's own metrics.
   */
  measure: (text: string, fontSize: number) => number;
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

type Kind = "root" | "branch" | "leaf";

/** A node with its place on the map. */
type Placed = {
  /** Unique per node: its kind and the names on its path from the root. */
  key: string;
  kind: Kind;
  node: TreeNode;
  /** 1: right of the root, -1: left, 0: the root itself. */
  side: 1 | -1 | 0;
  x: number;
  y: number;
  /** The label, on one or two lines, relative to the node's position. */
  lines: { text: string; y: number }[];
  /** Size of the label's pill (root and branches). */
  width: number;
  height: number;
  fontSize: number;
  /** The link from the node's parent; the root has none. */
  path?: string;
};

/** A branch with its leaves, and the box behind them that hover tints. */
type Group = {
  key: string;
  /** The branch first, then its leaves. */
  nodes: Placed[];
  box: { x: number; y: number; width: number; height: number; rx: number };
};

type Bounds = { left: number; right: number; top: number; bottom: number };

/**
 * Splits the branches into a right and a left side with about the same
 * number of leaves, keeping their order: the first branches go right.
 */
function splitIndex(counts: number[]): number {
  const total = d3.sum(counts);
  let best = counts.length;
  let bestDiff = Infinity;
  let sum = 0;
  counts.forEach((count, i) => {
    sum += count;
    const diff = Math.abs(total - 2 * sum);
    if (i < counts.length - 1 && diff < bestDiff) {
      best = i + 1;
      bestDiff = diff;
    }
  });
  return best;
}

const link = d3.linkHorizontal();
const curve = (source: [number, number], target: [number, number]) =>
  link({ source, target }) ?? "";

/**
 * Curve from the bottom of the root (0, top) to a branch's pill (x, y): it
 * leaves the root straight down and reaches the branch level, with no
 * corners.
 */
const drop = (top: number, x: number, y: number) =>
  `M0,${top}C0,${y},${x / 2},${y},${x},${y}`;

/**
 * Lays out the root, its children (the branches) and theirs (the leaves),
 * in the map's own units with the root centred on x = 0. Deeper levels are
 * not drawn.
 */
function place(
  data: TreeNode,
  { fontSize: fs, wrapWidth, measure }: HierarchyMapOptions,
): { top?: Placed; groups: Group[]; bounds: Bounds } {
  const branches = data.children ?? [];
  if (!data.name && branches.length === 0) {
    return { groups: [], bounds: { left: 0, right: 0, top: 0, bottom: 0 } };
  }

  const rootFs = fs * 1.25;
  /** Vertical distance between two leaves. */
  const row = fs * 1.4;
  /** Extra space between two branches' leaves, in rows. */
  const branchGap = 0.5;
  const pad = {
    pill: fs * 0.75,
    gap: fs * 1.5,
    dot: fs * 0.5,
    edge: fs * 0.25,
    /** Space between a branch's labels and the edge of its box. */
    box: fs * 0.25,
  };

  /** Splits a long branch label into two lines of about the same width. */
  const wrap = (label: string): string[] => {
    if (measure(label, fs) <= wrapWidth * fs) return [label];
    const words = label.split(" ");
    let best = [label];
    let bestWidth = Infinity;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const width = Math.max(...lines.map((line) => measure(line, fs)));
      if (width < bestWidth) {
        best = lines;
        bestWidth = width;
      }
    }
    return best;
  };
  /** Lines centred on the node. */
  const stack = (lines: string[], size: number) =>
    lines.map((text, n) => ({
      text,
      y: (n - (lines.length - 1) / 2) * size * 1.2,
    }));

  const rootWidth = measure(data.name, rootFs) + 2 * pad.pill;
  const rootHeight = rootFs * 1.8;
  // The root's pill sits above the first row; branches leave from its bottom.
  const rootBottom = -pad.gap;
  const rootY = rootBottom - rootHeight / 2;
  const top: Placed = {
    key: `root:${data.name}`,
    kind: "root",
    node: data,
    side: 0,
    x: 0,
    y: rootY,
    lines: stack([data.name], rootFs),
    width: rootWidth,
    height: rootHeight,
    fontSize: rootFs,
  };
  const groups: Group[] = [];

  const labels = branches.map((b) => wrap(b.name));
  const widths = labels.map(
    (lines) => Math.max(...lines.map((l) => measure(l, fs))) + 2 * pad.pill,
  );
  const heights = labels.map((lines) => fs * (0.6 + 1.2 * lines.length));
  const leafWidths = branches.map((b) =>
    Math.max(0, ...(b.children ?? []).map((c) => measure(c.name, fs))),
  );

  // D3's tidy tree sets the vertical positions: leaves one row apart, and
  // each branch centred on its leaves.
  type Slot = { children?: Slot[] };
  const layout = d3
    .tree<Slot>()
    .nodeSize([row, 1])
    .separation((a, b) => (a.parent === b.parent ? 1 : 1 + branchGap));

  const split = splitIndex(
    branches.map((b) => Math.max(1, b.children?.length ?? 0)),
  );
  const all = branches.map((_, i) => i);
  const sides = [
    { side: 1 as const, parts: all.slice(0, split) },
    { side: -1 as const, parts: all.slice(split) },
  ];

  const extent = { 1: 0, [-1]: 0 } as Record<1 | -1, number>;
  let bottom = 0;
  for (const { side, parts } of sides) {
    if (parts.length === 0) continue;
    // Each side's columns are only as wide as that side's longest labels.
    const maxBranch = Math.max(...parts.map((i) => widths[i]));
    const maxLeaf = Math.max(...parts.map((i) => leafWidths[i]));
    const branchX = pad.gap + maxBranch / 2;
    const leafX = branchX + maxBranch / 2 + pad.gap;
    const outer = leafX + pad.dot + maxLeaf + pad.edge;
    extent[side] = outer;

    const tree = layout(
      d3.hierarchy<Slot>({
        children: parts.map((i) => ({
          children: (branches[i].children ?? []).map(() => ({})),
        })),
      }),
    );
    const branchNodes = tree.children ?? [];
    // Both sides start at the top (y = 0).
    const shift = -Math.min(
      ...branchNodes.map((b, k) =>
        Math.min(
          (b.children?.[0]?.x ?? b.x) - row / 2,
          b.x - heights[parts[k]] / 2,
        ),
      ),
    );

    branchNodes.forEach((b, k) => {
      const i = parts[k];
      const branch = branches[i];
      const y = b.x + shift;
      const x = side * branchX;
      const key = `branch:${data.name}/${branch.name}`;
      const members: Placed[] = [];
      members.push({
        key,
        kind: "branch",
        node: branch,
        side,
        x,
        y,
        lines: stack(labels[i], fs),
        width: widths[i],
        height: heights[i],
        fontSize: fs,
        path: drop(rootBottom, side * (branchX - widths[i] / 2), y),
      });
      (b.children ?? []).forEach((l, j) => {
        const leaf = branch.children![j];
        const leafY = l.x + shift;
        members.push({
          key: `leaf:${data.name}/${branch.name}/${leaf.name}`,
          kind: "leaf",
          node: leaf,
          side,
          x: side * leafX,
          y: leafY,
          lines: stack([leaf.name], fs),
          width: 0,
          height: 0,
          fontSize: fs,
          path: curve(
            [side * (branchX + widths[i] / 2), y],
            [side * (leafX - pad.dot / 2), leafY],
          ),
        });
      });
      // The box around the branch and its leaves.
      const leaves = members.slice(1);
      const boxTop =
        Math.min((leaves[0]?.y ?? y) - row / 2, y - heights[i] / 2) - pad.box;
      const boxBottom =
        Math.max((leaves.at(-1)?.y ?? y) + row / 2, y + heights[i] / 2) +
        pad.box;
      const inner = branchX - widths[i] / 2 - pad.box;
      groups.push({
        key,
        nodes: members,
        box: {
          x: side === 1 ? inner : -outer,
          y: boxTop,
          width: outer - inner,
          height: boxBottom - boxTop,
          rx: fs * 0.75,
        },
      });
      bottom = Math.max(bottom, boxBottom);
    });
  }

  return {
    top,
    groups,
    bounds: {
      left: Math.max(extent[-1], rootWidth / 2),
      right: Math.max(extent[1], rootWidth / 2),
      top: rootY - top.height / 2,
      bottom,
    },
  };
}

/** Sets a list link's target, hover text and label from its node. */
const linkTo = <P extends d3.BaseType, PD>(
  a: d3.Selection<HTMLAnchorElement, TreeNode, P, PD>,
) =>
  a
    .attr("href", (d) => d.href ?? null)
    .attr("title", (d) => d.description ?? null)
    .text((d) => d.name);

/**
 * A two-sided mind map of a tree. The root sits on top, centred; its
 * children (the branches) are split between the right and the left, with
 * about as many leaves on each side, and each branch's children (the
 * leaves) form a column beside it. Every column is only as wide as its
 * longest label, measured with the `measure` option, and long branch
 * labels wrap onto two lines.
 *
 * Every node with an `href` is a link, and its `description` is its hover
 * text. Hovering a branch or any of its leaves tints the box behind them.
 * New nodes and links fade in where they belong; nodes that stay move to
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
  // Each branch is a group with its box, links and nodes, so hovering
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

    const { top, groups, bounds } = place(data, opts);
    // A map drawn on an empty chart is placed at once and fades in; a map
    // that changes moves to its new place.
    const fitted = fit(bounds);
    viewHeight = fitted.height;
    (drawn ? animate(plot) : plot).attr("transform", fitted.transform);
    (drawn ? animate(svg) : svg).attr("viewBox", [
      0,
      0,
      size.width,
      viewHeight,
    ]);
    drawn = groups.length > 0 || top !== undefined;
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
      .data(groups, (d) => d.key)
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
    drawNodes(rootLayer, () => (top ? [top] : []));

    // The same tree as nested lists.
    const shown = top ? [data] : [];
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
    branchItems
      .selectAll("ul.tree-leaves")
      .data((d) => (d.children?.length ? [d] : []))
      .join((enter) => enter.append("ul").attr("class", "tree-leaves"))
      .selectAll<HTMLLIElement, TreeNode>("li")
      .data(
        (d) => d.children ?? [],
        (d) => d.name,
      )
      .join((enter) => {
        const li = enter.append("li");
        li.append("a");
        return li;
      })
      .select<HTMLAnchorElement>("a")
      .call(linkTo);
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
