import radialTree from "@charts/hierarchy/radialTree";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree } from "./trees";
import { datasets, sizes } from "../presets";
import type { TreeNode } from "@charts/core/shapes";

describeChartContract(
  "radialTree",
  radialTree,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "g.tree-node" },
  testOptions,
);

const make = () => radialTree({ width: 300, height: 300, ...testOptions });

/** The distance a node is moved out from the middle. */
const reachOf = (g: Element) => {
  const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(g.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  return Math.hypot(x, y);
};

test("draws a dot per node, each level a ring further out", () => {
  const chart = make();
  chart.update(tree);
  const nodes = Array.from(chart.querySelectorAll("g.tree-node"));
  expect(nodes).toHaveLength(9);
  const byName = Object.fromEntries(
    nodes.map((g) => [g.querySelector("text")!.textContent, reachOf(g)]),
  );
  expect(byName.Root).toBe(0);
  expect(byName.Alpha).toBeGreaterThan(0);
  expect(byName.a1).toBeGreaterThan(byName.Alpha);
  expect(byName.a1).toBeCloseTo(byName.c1);
});

test("keeps room round the edge for the leaves' names", () => {
  const chart = make();
  chart.update(tree);
  const outer = Math.max(
    ...Array.from(chart.querySelectorAll("g.tree-node"), reachOf),
  );
  // Half the side, less the margin, the longest leaf name and a gap.
  expect(outer).toBeLessThanOrEqual(150 - testOptions.margin - 2 * 6);
});

test("in a wide box, spreads the tree wider than it is tall", () => {
  const chart = radialTree({ width: 600, height: 300, ...testOptions });
  chart.update(tree);
  const points = Array.from(chart.querySelectorAll("g.tree-node"), (g) =>
    /translate\(([-\d.e]+),([-\d.e]+)\)/
      .exec(g.getAttribute("transform")!)!
      .slice(1)
      .map(Number),
  );
  const spread = (i: number) =>
    Math.max(...points.map((p) => p[i])) - Math.min(...points.map((p) => p[i]));
  expect(spread(0)).toBeGreaterThan(spread(1) * 1.2);
});

test("writes a parent's name smaller, or not at all, rather than over another name", () => {
  const crowded = {
    name: "Root",
    children: Array.from({ length: 8 }, (_, i) => ({
      name: `A long group name ${i}`,
      children: [{ name: `leaf ${i}` }],
    })),
  };
  const chart = radialTree({ width: 240, height: 240, ...testOptions });
  chart.update(crowded);
  const names = Array.from(chart.querySelectorAll("text.parent-name"));
  const hidden = names.filter((t) => t.getAttribute("display") === "none");
  expect(hidden.length).toBeGreaterThan(0);
  for (const t of names) {
    expect(parseFloat((t as SVGElement).style.fontSize)).toBeGreaterThanOrEqual(
      7,
    );
  }
});

/** A leaf's name as a line from where it starts to where it ends. */
const nameLine = (g: Element) => {
  const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(g.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  const text = g.querySelector("text")!;
  const turn =
    (Number(/rotate\(([-\d.e]+)\)/.exec(text.getAttribute("transform")!)![1]) *
      Math.PI) /
    180;
  const size = parseFloat(text.style.fontSize);
  // The same estimate the chart uses: 6px a character at 10px.
  const length = (text.textContent!.length * 6 * size) / 10;
  const start = Number(text.getAttribute("x"));
  const end = start + (start < 0 ? -length : length);
  const at = (d: number): [number, number] => [
    x + d * Math.cos(turn),
    y + d * Math.sin(turn),
  ];
  return { from: at(start), to: at(end), size };
};

/** The shortest distance between two line segments that do not cross. */
const gap = (
  [a, b]: [number, number][],
  [c, d]: [number, number][],
): number => {
  const toSegment = (
    p: [number, number],
    [s, e]: [number, number][],
  ): number => {
    const [dx, dy] = [e[0] - s[0], e[1] - s[1]];
    const t = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - s[0]) * dx + (p[1] - s[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    return Math.hypot(p[0] - s[0] - t * dx, p[1] - s[1] - t * dy);
  };
  return Math.min(
    toSegment(a, [c, d]),
    toSegment(b, [c, d]),
    toSegment(c, [a, b]),
    toSegment(d, [a, b]),
  );
};

test.each(Object.entries(sizes))(
  "writes the tree of life's leaf names clear of each other (%s)",
  (_, { size }) => {
    const chart = radialTree({ ...size, ...testOptions });
    chart.update(datasets.life.data as TreeNode);
    const lines = Array.from(
      chart.querySelectorAll("g.tree-node.leaf"),
      nameLine,
    );
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const [p, q] = [lines[i], lines[j]];
        expect(gap([p.from, p.to], [q.from, q.to])).toBeGreaterThanOrEqual(
          ((p.size + q.size) / 2) * 0.8,
        );
      }
    }
  },
);

test("puts the root in the middle of the box", () => {
  const chart = radialTree({ width: 600, height: 300, ...testOptions });
  chart.update(datasets.life.data as TreeNode);
  const g = chart.querySelector("svg > g")!;
  expect(g.getAttribute("transform")).toBe("translate(300,150)");
  const life = Array.from(chart.querySelectorAll("g.tree-node")).find(
    (n) => n.querySelector("text")!.textContent === "Life",
  )!;
  expect(reachOf(life)).toBe(0);
});
