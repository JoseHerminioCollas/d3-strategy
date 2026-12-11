import lineChart from "@charts/lineChart";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

describeChartContract(
  "lineChart",
  lineChart,
  {
    data: [1, 5, 3, 8],
    changed: [2, 4, 6, 1],
    empty: [],
    marks: "path.line",
  },
  testOptions,
);

/** The y coordinates in a path's d attribute, such as "M30,270L120,30". */
const yCoordinates = (d: string) =>
  Array.from(d.matchAll(/[ML][^,]+,([-\d.e]+)/g), (m) => Number(m[1]));

test("draws one point per value", () => {
  const chart = lineChart({ width: 300, height: 300, ...testOptions });
  chart.update([1, 5, 3, 8]);
  const d = chart.querySelector("path.line")!.getAttribute("d")!;
  expect(yCoordinates(d)).toHaveLength(4);
});

test("keeps negative values inside the plot area", () => {
  const margin = 30;
  const chart = lineChart({ width: 300, height: 300, ...testOptions, margin });
  chart.update([-40, 10, 100, -5]);
  const d = chart.querySelector("path.line")!.getAttribute("d")!;
  for (const y of yCoordinates(d)) {
    expect(y).toBeGreaterThanOrEqual(margin);
    expect(y).toBeLessThanOrEqual(300 - margin);
  }
});

test("draws a flat line for equal values without dividing by zero", () => {
  const chart = lineChart({ width: 300, height: 300, ...testOptions });
  chart.update([4, 4, 4]);
  const d = chart.querySelector("path.line")!.getAttribute("d")!;
  expect(d).not.toMatch(/NaN/);
});
