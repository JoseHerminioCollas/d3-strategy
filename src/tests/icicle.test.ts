import icicle from "@charts/hierarchy/icicle";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { datasets } from "../presets";
import { minTextSize } from "@charts/core/labelParts";
import type { TreeNode } from "@charts/core/shapes";
import { changedTree, emptyTree, translateOf, tree } from "./trees";

describeChartContract(
  "icicle",
  icicle,
  {
    data: tree,
    changed: changedTree,
    empty: emptyTree,
    marks: "g.icicle-node",
  },
  testOptions,
);

const make = () => icicle({ width: 400, height: 300, ...testOptions });

test("draws a box per node, a column per level, as tall as its leaves", () => {
  const chart = make();
  chart.update(tree);
  const boxes = Object.fromEntries(
    Array.from(chart.querySelectorAll("g.icicle-node"), (g) => [
      g.querySelector("title")!.textContent,
      {
        at: translateOf(g),
        height: Number(g.querySelector("rect")!.getAttribute("height")),
      },
    ]),
  );
  expect(Object.keys(boxes)).toHaveLength(9);
  expect(boxes["Root (5)"].at[0]).toBeLessThan(boxes["Alpha (2)"].at[0]);
  expect(boxes["Alpha (2)"].at[0]).toBeLessThan(boxes.a1.at[0]);
  // Alpha has two leaves and Gamma one (each less the 1-unit gap).
  expect(boxes["Alpha (2)"].height + 1).toBeCloseTo(
    2 * (boxes["Gamma (1)"].height + 1),
  );
});

test("a name that doesn't fit at the name size is written smaller, not below the smallest text size", () => {
  let smallerSeen = 0;
  for (let height = 300; height <= 420; height += 20) {
    const chart = icicle({ width: 600, height, ...testOptions });
    chart.update(datasets.d3Tree.data as TreeNode);
    const smaller = Array.from(chart.querySelectorAll("text")).filter(
      (t) => t.getAttribute("display") !== "none" && t.style.fontSize,
    );
    smallerSeen += smaller.length;
    for (const t of smaller)
      expect(parseFloat(t.style.fontSize)).toBeGreaterThanOrEqual(minTextSize);
    chart.destroy();
  }
  expect(smallerSeen).toBeGreaterThan(0);
});

test("a name too wide for its narrow box is written upward, when the box is tall enough", () => {
  const chart = icicle({ width: 300, height: 300, ...testOptions });
  chart.update(datasets.life.data as TreeNode);
  const upward = Array.from(chart.querySelectorAll("text")).filter(
    (t) =>
      t.getAttribute("display") !== "none" &&
      /rotate\(-90\)/.test(t.getAttribute("transform") ?? ""),
  );
  expect(upward.length).toBeGreaterThan(0);
  chart.destroy();
});
