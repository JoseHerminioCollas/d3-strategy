import multiLine from "@charts/series/multiLine";
import type { Series } from "@charts/core/shapes";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const quarters: Series = {
  x: ["Q1", "Q2", "Q3"],
  series: [
    { name: "Apples", values: [30, 25, 35] },
    { name: "Figs", values: [10, 18, 26] },
  ],
};

const weeks: Series = {
  x: [new Date(2024, 0, 1), new Date(2024, 0, 8), new Date(2024, 0, 15)],
  series: [{ name: "Phone", values: [40, 42, 45] }],
};

describeChartContract(
  "multiLine",
  multiLine,
  {
    data: quarters,
    changed: {
      ...quarters,
      series: quarters.series.map((s) => ({
        ...s,
        values: s.values.map((v) => v + 1),
      })),
    },
    empty: { x: [], series: [] },
    marks: "path.line",
  },
  testOptions,
);

const make = () => multiLine({ width: 300, height: 300, ...testOptions });

const numbersIn = (d: string) => d.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number);

test("draws a line per series, each in its own color, with a dot per value", () => {
  const chart = make();
  chart.update(quarters);
  const groups = Array.from(chart.querySelectorAll("g.series"));
  expect(groups).toHaveLength(2);
  expect(new Set(groups.map((g) => g.getAttribute("data-series"))).size).toBe(
    2,
  );
  expect(chart.querySelectorAll("circle.series-dot")).toHaveLength(6);
  const titles = Array.from(
    chart.querySelectorAll("circle.series-dot title"),
    (t) => t.textContent,
  );
  expect(titles).toContain("Figs, Q2: 18");
});

test("names each line at its right end, in the line's color", () => {
  const chart = make();
  chart.update(quarters);
  const names = Array.from(chart.querySelectorAll("text.series-name"));
  expect(names.map((n) => n.textContent).sort()).toEqual(["Apples", "Figs"]);
  const color = (selector: string) =>
    chart.querySelector(selector)!.getAttribute("data-series");
  const apples = names.find((n) => n.textContent === "Apples")!;
  expect(apples.getAttribute("data-series")).toBe(color("g.series"));
  // The name starts right of the line's last point.
  const line = chart.querySelector("g.series path.line")!.getAttribute("d")!;
  const xs = numbersIn(line).filter((_, i) => i % 2 === 0);
  expect(Number(apples.getAttribute("x"))).toBeGreaterThan(Math.max(...xs));
});

test("moves names apart when their lines end close together", () => {
  const chart = make();
  chart.update({
    x: ["a", "b"],
    series: [
      { name: "One", values: [0, 50] },
      { name: "Two", values: [100, 50] },
      { name: "Three", values: [20, 51] },
    ],
  });
  const ys = Array.from(chart.querySelectorAll("text.series-name"), (t) =>
    Number(t.getAttribute("y")),
  ).sort((a, b) => a - b);
  for (let i = 1; i < ys.length; i++) {
    expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12 - 1e-9);
  }
});

test("draws dates on a time axis, in order", () => {
  const chart = make();
  chart.update(weeks);
  const d = chart.querySelector("path.line")!.getAttribute("d")!;
  expect(d).not.toMatch(/NaN/);
  const xs = numbersIn(d).filter((_, i) => i % 2 === 0);
  expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  expect(chart.querySelector("text.series-name")!.textContent).toBe("Phone");
});

test("keeps a line's node when its values change, and removes a dropped one", () => {
  const chart = make();
  chart.update(quarters);
  const figs = chart.querySelectorAll("g.series")[1];
  chart.update({
    ...quarters,
    series: [{ name: "Figs", values: [1, 2, 3] }],
  });
  const groups = chart.querySelectorAll("g.series");
  expect(groups).toHaveLength(1);
  expect(groups[0]).toBe(figs);
});
