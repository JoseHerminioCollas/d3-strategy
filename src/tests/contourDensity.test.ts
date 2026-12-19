import contourDensity from "@charts/points/contourDensity";
import type { Point } from "@charts/shapes";
import { describeChartContract } from "./chartContract";
import { contourOptions } from "./options";
import { movedPoints, points } from "./points";

describeChartContract(
  "contourDensity",
  contourDensity,
  { data: points, changed: movedPoints, empty: [], marks: "circle.point" },
  contourOptions,
);

const make = () =>
  contourDensity({ width: 300, height: 300, ...contourOptions });

/** Two clumps of points. */
const clumps: Point[] = [
  ...Array.from({ length: 20 }, (_, i) => ({
    x: 10 + (i % 4),
    y: 10 + (i % 5),
  })),
  ...Array.from({ length: 20 }, (_, i) => ({
    x: 80 + (i % 4),
    y: 70 + (i % 5),
  })),
];

test("draws contours shaded in levels from 1 to 5, light to dark", () => {
  const chart = make();
  chart.update(clumps);
  const levels = Array.from(chart.querySelectorAll("path.contour"), (p) =>
    Number(p.getAttribute("data-level")),
  );
  expect(levels.length).toBeGreaterThan(2);
  expect(levels[0]).toBe(1);
  expect(levels.at(-1)).toBe(5);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(chart.querySelectorAll("circle.point")).toHaveLength(40);
});

test("clips the contours to the plot", () => {
  const chart = make();
  chart.update(clumps);
  const group = chart.querySelector("g.contours")!;
  const id = /url\(#(.+)\)/.exec(group.getAttribute("clip-path")!)![1];
  const rect = chart.querySelector(`clipPath#${id} rect`)!;
  expect(Number(rect.getAttribute("x"))).toBe(contourOptions.margin);
  expect(Number(rect.getAttribute("width"))).toBe(
    300 - 2 * contourOptions.margin,
  );
});

test("draws no contours for no points", () => {
  const chart = make();
  chart.update(clumps);
  chart.update([]);
  expect(chart.querySelectorAll("path.contour")).toHaveLength(0);
});

test("titles the axes, and keeps the contours above the x title", () => {
  const chart = contourDensity({
    width: 300,
    height: 300,
    ...contourOptions,
    xLabel: "Across",
    yLabel: "Up",
  });
  chart.update(clumps);
  expect(
    Array.from(chart.querySelectorAll("text.axis-title"), (t) => t.textContent),
  ).toEqual(["Across", "Up"]);
  const rect = chart.querySelector("clipPath rect")!;
  expect(Number(rect.getAttribute("height"))).toBe(
    300 - 2 * contourOptions.margin - 12,
  );
});
