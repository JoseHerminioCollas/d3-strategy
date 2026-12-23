// Series data for the series charts' tests.
import type { Series } from "@charts/core/shapes";

export const quarters: Series = {
  x: ["Q1", "Q2", "Q3"],
  series: [
    { name: "Apples", values: [30, 25, 35] },
    { name: "Figs", values: [10, 18, 26] },
  ],
};

/** The same x and series as `quarters`, every value one more. */
export const quartersChanged: Series = {
  ...quarters,
  series: quarters.series.map((s) => ({
    ...s,
    values: s.values.map((v) => v + 1),
  })),
};

export const weeks: Series = {
  x: [new Date(2024, 0, 1), new Date(2024, 0, 8), new Date(2024, 0, 15)],
  series: [
    { name: "Phone", values: [40, 42, 45] },
    { name: "Tablet", values: [12, 11, 13] },
  ],
};

export const emptySeries: Series = { x: [], series: [] };

/** The numbers in an SVG path or transform. */
export const numbersIn = (d: string) =>
  d.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number);
