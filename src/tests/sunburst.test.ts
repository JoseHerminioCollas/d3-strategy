import sunburst from "@charts/sunburst";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree } from "./trees";

describeChartContract(
  "sunburst",
  sunburst,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "path.segment" },
  testOptions,
);

const make = () => sunburst({ width: 300, height: 300, ...testOptions });

test("draws a segment per node, colored by top-level group", () => {
  const chart = make();
  chart.update(tree);
  const segments = Array.from(chart.querySelectorAll("path.segment"));
  expect(segments).toHaveLength(9);
  const color = Object.fromEntries(
    segments.map((p) => [
      p.querySelector("title")!.textContent,
      p.getAttribute("data-color"),
    ]),
  );
  expect(color["Root (5)"]).toBeNull();
  expect(color.a1).toBe(color["Alpha (2)"]);
  expect(color["Beta (2)"]).not.toBe(color["Alpha (2)"]);
  for (const p of segments) expect(p.getAttribute("d")).not.toMatch(/NaN/);
});

test("writes a name only where it fits", () => {
  const big = make();
  big.update(tree);
  const shown = (chart: Element) =>
    Array.from(chart.querySelectorAll("text.segment-label")).filter(
      (t) => t.getAttribute("display") !== "none",
    ).length;
  const small = sunburst({ width: 60, height: 60, ...testOptions });
  small.update(tree);
  expect(shown(big)).toBeGreaterThan(shown(small));
});
