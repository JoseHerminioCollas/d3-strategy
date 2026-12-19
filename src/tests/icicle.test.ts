import icicle from "@charts/hierarchy/icicle";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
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
