import boxPlot from "@charts/numbers/boxPlot";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const values = [1, 2, 3, 4, 5, 6, 7, 8, 9];

describeChartContract(
  "boxPlot",
  boxPlot,
  {
    data: values,
    changed: values.map((v) => v * 2),
    empty: [],
    marks: "rect.box",
  },
  testOptions,
);

// 400 tall with a margin of 30 and a y domain of 0 to 100 gives 3.4 units
// a value, so positions are easy to check: y(v) = 370 - 3.4 v.
const make = () => boxPlot({ width: 300, height: 400, ...testOptions });
const y = (v: number) => 370 - 3.4 * v;
const attr = (chart: Element, selector: string, name: string) =>
  Number(chart.querySelector(selector)!.getAttribute(name));

test("draws the quartiles, the median and the whiskers", () => {
  const chart = make();
  // Quartiles 30, 50, 70: the box reaches 1.5 × 40 = 60 beyond them.
  chart.update([0, 20, 30, 40, 50, 60, 70, 80, 100]);
  expect(attr(chart, "rect.box", "y")).toBeCloseTo(y(70));
  expect(attr(chart, "rect.box", "height")).toBeCloseTo(y(30) - y(70));
  expect(attr(chart, "line.median", "y1")).toBeCloseTo(y(50));
  expect(attr(chart, "line.whisker", "y1")).toBeCloseTo(y(0));
  expect(attr(chart, "line.whisker", "y2")).toBeCloseTo(y(100));
  expect(chart.querySelectorAll("circle.outlier")).toHaveLength(0);
});

test("draws values beyond the whiskers as outliers", () => {
  const chart = make();
  // Quartiles 3, 5, 7: anything over 7 + 1.5 × 4 = 13 is an outlier.
  // The data run from 0, so the y axis runs from 0 to 100 as above.
  chart.update([0, 2, 3, 4, 5, 6, 7, 8, 100]);
  const outliers = Array.from(chart.querySelectorAll("circle.outlier"), (c) =>
    Number(c.getAttribute("cy")),
  );
  expect(outliers).toHaveLength(1);
  expect(outliers[0]).toBeCloseTo(y(100));
  expect(attr(chart, "line.whisker", "y2")).toBeCloseTo(y(8));
});

test("draws a single value as a flat box", () => {
  const chart = make();
  chart.update([5]);
  expect(attr(chart, "rect.box", "height")).toBe(0);
  expect(chart.querySelector("rect.box")!.getAttribute("y")).not.toMatch(/NaN/);
});

const written = (
  chart: Element,
): Record<string, { text: string | null; y: number }> =>
  Object.fromEntries(
    Array.from(chart.querySelectorAll(".box-value text"), (t) => [
      t.getAttribute("data-stat"),
      { text: t.textContent, y: Number(t.getAttribute("y")) },
    ]),
  );

test("writes the whisker ends, quartiles and median beside the box", () => {
  const chart = make();
  chart.update([0, 20, 30, 40, 50, 60, 70, 80, 100]);
  const values = written(chart);
  expect(
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.text])),
  ).toEqual({ hi: "100", q3: "70", median: "50", q1: "30", lo: "0" });
  // Far enough apart, each sits level with its value.
  expect(values.median.y).toBeCloseTo(y(50));
  expect(values.lo.y).toBeCloseTo(y(0));
});

test("moves crowded values apart, keeping their order", () => {
  const chart = make();
  // Quartiles 49, 50, 51 sit about 3 units apart on screen.
  chart.update([0, 48, 49, 49, 50, 51, 51, 52, 100]);
  const { hi, q3, median, q1, lo } = written(chart);
  const ys = [hi, q3, median, q1, lo].map((v) => v.y);
  for (let i = 1; i < ys.length; i++)
    expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(11 - 1e-6);
  // The crowd stays centred on the median.
  expect((q3.y + q1.y) / 2).toBeCloseTo(median.y);
});

test("names the five numbers in the box's hover text, and each outlier", () => {
  const chart = make();
  // With 40 added: quartiles 3.25 and 7.75, written to one decimal place.
  chart.update([...values, 40]);
  expect(chart.querySelector("g.box-plot > title")!.textContent).toBe(
    [
      "Upper whisker: 9",
      "Upper quartile: 7.8",
      "Median: 5.5",
      "Lower quartile: 3.3",
      "Lower whisker: 1",
    ].join("\n"),
  );
  expect(chart.querySelector("circle.outlier > title")!.textContent).toBe(
    "Outlier: 40",
  );
});
