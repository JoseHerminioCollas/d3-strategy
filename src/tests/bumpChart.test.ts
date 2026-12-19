import bumpChart, { ranksOf } from "@charts/series/bumpChart";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { emptySeries, quarters } from "./series";

// Same ranks, different values, so the same marks.
const nudged = {
  ...quarters,
  series: quarters.series.map((s) => ({
    ...s,
    values: s.values.map((v) => v + 1),
  })),
};

describeChartContract(
  "bump",
  bumpChart,
  { data: quarters, changed: nudged, empty: emptySeries, marks: "circle" },
  testOptions,
);

const make = () => bumpChart({ width: 300, height: 300, ...testOptions });

test("ranks each x's values, largest first, ties to the first listed", () => {
  expect(
    ranksOf({
      x: ["a", "b", "c"],
      series: [
        { name: "One", values: [3, 1, 2] },
        { name: "Two", values: [1, 3, 2] },
        { name: "Three", values: [2, 2, 2] },
      ],
    }),
  ).toEqual([
    [1, 3, 1],
    [3, 1, 2],
    [2, 2, 3],
  ]);
});

test("puts rank 1 at the top, and names each line at both ends", () => {
  const chart = make();
  chart.update(quarters);
  const lineOf = (name: string) =>
    Array.from(chart.querySelectorAll("g.bump")).find((g) =>
      g.querySelector("circle title")!.textContent!.startsWith(name),
    )!;
  const cy = (name: string, i: number) => {
    const dots = lineOf(name).querySelectorAll("circle");
    return Number(dots[i].getAttribute("cy"));
  };
  // Apples leads every quarter.
  expect(cy("Apples", 0)).toBeLessThan(cy("Figs", 0));
  const names = Array.from(
    chart.querySelectorAll("text.series-name"),
    (t) => t.textContent,
  );
  expect(names.sort()).toEqual(["Apples", "Apples", "Figs", "Figs"]);
  expect(chart.querySelector("circle title")!.textContent).toBe(
    "Apples, Q1: rank 1 (30)",
  );
});
