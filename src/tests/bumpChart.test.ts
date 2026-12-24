import bumpChart, { ranksOf } from "@charts/series/bumpChart";
import { textWidthAt, tickSize } from "@charts/core/labelParts";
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

/** Ten names over 13 months. */
const crowded = {
  x: Array.from({ length: 13 }, (_, i) => new Date(2025, 5 + i, 1)),
  series: Array.from({ length: 10 }, (_, k) => ({
    name: `Series ${k}`,
    values: Array.from({ length: 13 }, (_, i) => (k * 7 + i * k) % 11),
  })),
};

test("in a narrow chart, names only the right ends, with dots that don't touch", () => {
  const chart = bumpChart({ width: 240, height: 240, ...testOptions });
  chart.update(crowded);
  const names = Array.from(chart.querySelectorAll("text.series-name"));
  expect(names).toHaveLength(10);
  for (const t of names) expect(t.getAttribute("text-anchor")).toBe("start");
  const dots = Array.from(
    chart.querySelector("g.bump")!.querySelectorAll("circle"),
    (c) => [Number(c.getAttribute("cx")), Number(c.getAttribute("r"))],
  );
  for (let i = 1; i < dots.length; i++)
    expect(dots[i][0] - dots[i - 1][0]).toBeGreaterThan(
      dots[i][1] + dots[i - 1][1],
    );
});

test.each([200, 240, 360, 600])(
  "writes dates that don't touch, at %d",
  (width) => {
    const chart = bumpChart({
      width,
      height: 240,
      ...testOptions,
      locale: "en-US",
    });
    chart.update(crowded);
    const ticks = Array.from(chart.querySelectorAll(".tick"), (t) => ({
      x: Number(/translate\(([-\d.e]+)/.exec(t.getAttribute("transform")!)![1]),
      width: textWidthAt(t.querySelector("text")!.textContent!, tickSize),
    }));
    expect(ticks.length).toBeGreaterThan(0);
    for (let i = 1; i < ticks.length; i++)
      expect(ticks[i].x - ticks[i - 1].x).toBeGreaterThanOrEqual(
        (ticks[i].width + ticks[i - 1].width) / 2,
      );
  },
);
