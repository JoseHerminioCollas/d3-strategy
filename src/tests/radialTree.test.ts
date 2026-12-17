import radialTree from "@charts/radialTree";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree } from "./trees";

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
