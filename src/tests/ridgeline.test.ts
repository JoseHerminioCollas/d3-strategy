import ridgeline from "@charts/series/ridgeline";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { emptySeries, numbersIn, quarters, quartersChanged } from "./series";

describeChartContract(
  "ridgeline",
  ridgeline,
  {
    data: quarters,
    changed: quartersChanged,
    empty: emptySeries,
    marks: "path.ridge-area",
  },
  testOptions,
);

const make = () => ridgeline({ width: 300, height: 300, ...testOptions });

test("draws a row per series, top to bottom in series order, named", () => {
  const chart = make();
  chart.update(quarters);
  const rows = Array.from(chart.querySelectorAll("g.ridge"));
  expect(rows.map((r) => r.querySelector("text")!.textContent)).toEqual([
    "Apples",
    "Figs",
  ]);
  const [a, b] = rows.map((r) => numbersIn(r.getAttribute("transform")!)[1]);
  expect(b).toBeGreaterThan(a);
});

test("the tallest ridge reaches into the row above", () => {
  const chart = make();
  chart.update(quarters);
  const rows = Array.from(chart.querySelectorAll("g.ridge"));
  const [a, b] = rows.map((r) => numbersIn(r.getAttribute("transform")!)[1]);
  const apples = numbersIn(rows[0].querySelector("path")!.getAttribute("d")!);
  // Apples peaks at 35, the most: higher than one row's step.
  const peak = -Math.min(...apples.filter((_, i) => i % 2 === 1));
  expect(peak).toBeGreaterThan(b - a);
});
