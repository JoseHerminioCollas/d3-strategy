// Made-up data, to show a chart rather than a fact. Issue #31 replaces
// these with real data.
import type { LabelledValue, Matrix, Series } from "@charts/core/shapes";
import { daily } from "./build";

/** Scores in a test. */
export const testScores: number[] = [
  52, 58, 61, 63, 65, 66, 68, 69, 70, 71, 72, 72, 73, 74, 75, 76, 77, 78, 79,
  81, 82, 84, 86, 89, 93,
];

/** Temperatures, in °C. */
export const temperatures: number[] = [
  -8, -5, -3, 0, 2, 5, 9, 12, 15, 17, 16, 13, 8, 3, -2, -6,
];

/** Visitors on each day of a week. */
export const visitorsPerDay: LabelledValue[] = [
  { label: "Mon", value: 120 },
  { label: "Tue", value: 98 },
  { label: "Wed", value: 105 },
  { label: "Thu", value: 130 },
  { label: "Fri", value: 160 },
  { label: "Sat", value: 210 },
  { label: "Sun", value: 190 },
];

/**
 * Made-up daily step counts, in thousands, for 16 weeks from Monday 1
 * January 2024: a monthly rhythm, more on weekends and a small fixed
 * wiggle. A formula rather than random numbers, so the data set is the
 * same on every load.
 */
export const steps = daily(
  [2024, 1, 1],
  Array.from({ length: 16 * 7 }, (_, i) => {
    const weekend = i % 7 >= 5 ? 2.5 : 0;
    const rhythm = 2.5 * Math.sin((i / 30) * 2 * Math.PI);
    const wiggle = ((i * 37) % 10) / 10;
    return Math.round((7 + rhythm + weekend + wiggle) * 10) / 10;
  }),
);

/** Sales of four fruits in each quarter of a year. */
export const fruitQuarters: Series = {
  x: ["Q1", "Q2", "Q3", "Q4"],
  series: [
    { name: "Apples", values: [30, 25, 35, 50] },
    { name: "Bananas", values: [45, 48, 44, 40] },
    { name: "Cherries", values: [5, 22, 15, 4] },
    { name: "Figs", values: [10, 18, 26, 12] },
  ],
};

/**
 * Thousands of customers moving from the row's phone brand to the column's,
 * over a year; the diagonal is those who stayed.
 */
export const brandSwitches: Matrix = {
  names: ["Aster", "Birch", "Cedar", "Daisy", "Elm"],
  values: [
    [62, 14, 9, 5, 3],
    [18, 48, 11, 6, 2],
    [7, 12, 35, 8, 4],
    [4, 9, 6, 22, 3],
    [2, 3, 5, 4, 12],
  ],
};
