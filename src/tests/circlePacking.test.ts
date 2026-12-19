import circlePacking from "@charts/hierarchy/circlePacking";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree, translateOf } from "./trees";

describeChartContract(
  "circlePacking",
  circlePacking,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "g.pack-node" },
  testOptions,
);

const make = () => circlePacking({ width: 300, height: 300, ...testOptions });

const byTitle = (chart: Element) =>
  Object.fromEntries(
    Array.from(chart.querySelectorAll("g.pack-node"), (g) => [
      g.querySelector("title")!.textContent,
      {
        r: Number(g.querySelector("circle")!.getAttribute("r")),
        at: translateOf(g),
      },
    ]),
  );

test("draws a circle per node, each leaf inside its parent", () => {
  const chart = make();
  chart.update(tree);
  const circles = byTitle(chart);
  expect(Object.keys(circles)).toHaveLength(9);
  const alpha = circles["Alpha (2)"];
  const a1 = circles.a1;
  const apart = Math.hypot(a1.at[0] - alpha.at[0], a1.at[1] - alpha.at[1]);
  expect(apart + a1.r).toBeLessThanOrEqual(alpha.r + 1e-6);
});

test("makes every leaf the same size", () => {
  const chart = make();
  chart.update(tree);
  const circles = byTitle(chart);
  expect(circles.a1.r).toBeCloseTo(circles.c1.r);
});
