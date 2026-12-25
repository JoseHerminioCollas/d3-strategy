// Made-up data, to show a chart rather than a fact. Its values may change,
// so it is what the demo animation moves (matching.ts).
import type {
  Candles,
  LabelledValue,
  Matrix,
  Point,
  Records,
  Series,
} from "@charts/core/shapes";
import { daily, flowsOf, rounded } from "./build";

/**
 * Thousands of customers moving from the row's phone to the column's,
 * over a year; the diagonal is those who stayed.
 */
export const phoneSwitches: Matrix = {
  names: ["Xlon 3", "Edge2002", "Zento 5", "Orbo Max", "Pyxo 12"],
  values: [
    [62, 14, 9, 5, 3],
    [18, 48, 11, 6, 2],
    [7, 12, 35, 8, 4],
    [4, 9, 6, 22, 3],
    [2, 3, 5, 4, 12],
  ],
};

/** The scores of 25 students in a test, out of 100. */
export const testScores: number[] = [
  52, 58, 61, 63, 65, 66, 68, 69, 70, 71, 72, 72, 73, 74, 75, 76, 77, 78, 79,
  81, 82, 84, 86, 89, 93,
];

/** Temperatures on 16 days of a year, in °C. */
export const temperatures: number[] = [
  -8, -5, -3, 0, 2, 5, 9, 12, 15, 17, 16, 13, 8, 3, -2, -6,
];

/** Visitors on each day of a week. */
export const visitorsPerDay: LabelledValue[] = [
  { label: "Monday", value: 120 },
  { label: "Tuesday", value: 98 },
  { label: "Wednesday", value: 105 },
  { label: "Thursday", value: 130 },
  { label: "Friday", value: 160 },
  { label: "Saturday", value: 210 },
  { label: "Sunday", value: 190 },
];

/**
 * Daily step counts, in thousands, for 16 weeks from Monday 1 January 2024:
 * a monthly rhythm, more on weekends and a small fixed wiggle. A formula
 * rather than random numbers, so the data set is the same on every load.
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

/** Sales of four fruits in each quarter of a year, in tonnes. */
export const fruitQuarters: Series = {
  x: ["Quarter 1", "Quarter 2", "Quarter 3", "Quarter 4"],
  series: [
    { name: "Apples", values: [30, 25, 35, 50] },
    { name: "Bananas", values: [45, 48, 44, 40] },
    { name: "Cherries", values: [5, 22, 15, 4] },
    { name: "Figs", values: [10, 18, 26, 12] },
  ],
};

/**
 * Points in three clusters of 30, on a plane from 0 to 100. A seeded
 * generator, so the data set is the same on every load.
 */
export const clusters: Point[] = (() => {
  // A linear congruential generator: the same numbers from the same seed.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Roughly normal: the sum of three uniforms, centred.
  const spread = () => random() + random() + random() - 1.5;
  // Whole numbers, kept on the plane.
  const onPlane = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  return [
    { x: 30, y: 65, s: 14 },
    { x: 68, y: 72, s: 9 },
    { x: 55, y: 28, s: 12 },
  ].flatMap(({ x, y, s }) =>
    Array.from({ length: 30 }, () => ({
      x: onPlane(x + 2 * s * spread()),
      y: onPlane(y + 2 * s * spread()),
    })),
  );
})();

/** The phones of `phoneSwitches` on five measures. */
export const phoneRecords: Records = {
  fields: [
    { name: "Price", unit: "US$" },
    { name: "Battery", unit: "hours" },
    { name: "Screen", unit: "inches" },
    { name: "Weight", unit: "grams" },
    { name: "Camera", unit: "megapixels" },
  ],
  rows: [
    { label: "Xlon 3", values: [899, 26, 6.7, 215, 108] },
    { label: "Edge2002", values: [749, 21, 6.4, 188, 64] },
    { label: "Zento 5", values: [499, 30, 6.6, 205, 50] },
    { label: "Orbo Max", values: [1099, 24, 7.1, 240, 90] },
    { label: "Pyxo 12", values: [329, 18, 5.8, 160, 32] },
  ],
};

/**
 * Tonnes of fruit going from farms to those who buy it. There is nothing in
 * between: the animation moves each amount on its own, so what goes into a
 * middle node would no longer match what comes out.
 */
export const fruitFlows = flowsOf(
  [
    ["Hill Farm", "Supermarkets", 42],
    ["Hill Farm", "Street markets", 18],
    ["Hill Farm", "Juice makers", 12],
    ["River Farm", "Supermarkets", 25],
    ["River Farm", "Juice makers", 34],
    ["River Farm", "Restaurants", 9],
    ["Lake Farm", "Street markets", 22],
    ["Lake Farm", "Restaurants", 16],
    ["Lake Farm", "Schools", 14],
    ["Coast Farm", "Supermarkets", 15],
    ["Coast Farm", "Schools", 11],
  ],
  "tonnes",
);

/**
 * A share's price on 30 days from 1 January 2024, in US dollars, and the
 * shares traded, in thousands. Formulas rather than random numbers, so the
 * data set is the same on every load.
 */
export const sharePrices: Candles = (() => {
  const close = (day: number) =>
    rounded(60 + 9 * Math.sin(day / 5) + 4 * Math.sin(day * 1.9), 1);
  return {
    volumeUnit: "thousand shares",
    candles: Array.from({ length: 30 }, (_, i) => {
      const [from, to] = [close(i), close(i + 1)];
      return {
        start: new Date(2024, 0, 1 + i),
        end: new Date(2024, 0, 2 + i),
        open: from,
        high: rounded(Math.max(from, to) + 0.5 + ((i * 7) % 5) / 2, 1),
        low: rounded(Math.min(from, to) - 0.5 - ((i * 3) % 5) / 2, 1),
        close: to,
        volume: 20 + ((i * 37) % 60),
      };
    }),
  };
})();
