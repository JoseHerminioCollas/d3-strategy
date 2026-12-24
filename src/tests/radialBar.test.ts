import { textWidthAt } from "@charts/core/labelParts";
import radialBar from "@charts/labelled/radialBar";
import { describeChartContract } from "./chartContract";
import { radialBarOptions } from "./options";

const fruit = [
  { label: "Apples", value: 3 },
  { label: "Bananas", value: 5 },
  { label: "Cherries", value: 2 },
];

describeChartContract(
  "radialBar",
  radialBar,
  {
    data: fruit,
    changed: fruit.map((d, i) => ({ ...d, value: i + 1 })),
    empty: [],
    marks: "path.radial-bar",
  },
  radialBarOptions,
);

const make = () =>
  radialBar({ width: 300, height: 300, ...radialBarOptions, duration: 0 });

/** The farthest any point of a path's outline is from the centre. */
const reach = (path: Element) => {
  const numbers = (
    path.getAttribute("d")!.match(/-?[\d.]+(e-?\d+)?/g) ?? []
  ).map(Number);
  let far = 0;
  // Arc commands carry radii and flags as well as points; their radii are
  // the largest numbers, which is what is wanted here.
  for (const n of numbers) far = Math.max(far, Math.abs(n));
  return far;
};

test("draws one labelled bar per value, in order", () => {
  const chart = make();
  chart.update(fruit);
  expect(chart.querySelectorAll("path.radial-bar")).toHaveLength(3);
  expect(
    Array.from(
      chart.querySelectorAll("text.radial-bar-label"),
      (t) => t.textContent,
    ),
  ).toEqual(["Apples", "Bananas", "Cherries"]);
});

test("draws a longer bar for a larger value", () => {
  const chart = make();
  chart.update(fruit);
  const [apples, bananas, cherries] = Array.from(
    chart.querySelectorAll("path.radial-bar"),
    reach,
  );
  expect(bananas).toBeGreaterThan(apples);
  expect(apples).toBeGreaterThan(cherries);
});

test("keeps a bar's node when the order of values changes", () => {
  const chart = make();
  chart.update(fruit);
  const bananas = chart.querySelectorAll("path.radial-bar")[1];
  chart.update([fruit[1], fruit[0]]);
  expect(chart.querySelector("path.radial-bar")).toBe(bananas);
});

test("draws negative values as empty bars", () => {
  const chart = make();
  chart.update([
    { label: "up", value: 4 },
    { label: "down", value: -4 },
  ]);
  const [up, down] = Array.from(chart.querySelectorAll("path.radial-bar"));
  expect(down.getAttribute("d")).not.toMatch(/NaN/);
  expect(reach(down)).toBeLessThan(reach(up));
});

test("draws value rings, with their values in the locale", () => {
  const chart = radialBar({
    width: 300,
    height: 300,
    ...radialBarOptions,
    duration: 0,
    locale: "de-DE",
  });
  chart.update([{ label: "a", value: 4000 }]);
  const values = Array.from(
    chart.querySelectorAll(".ring text"),
    (t) => t.textContent,
  );
  expect(values.length).toBeGreaterThan(0);
  expect(values).toContain("4.000");
});

test("gives each bar its name and value as hover text", () => {
  const chart = make();
  chart.update(fruit);
  expect(
    Array.from(
      chart.querySelectorAll("path.radial-bar > title"),
      (t) => t.textContent,
    ),
  ).toEqual(["Apples: 3", "Bananas: 5", "Cherries: 2"]);
});

test.each([240, 360])("keeps long names inside a chart %d wide", (width) => {
  const chart = radialBar({
    width,
    height: width,
    ...radialBarOptions,
    duration: 0,
  });
  const names = ["Bitcoin", "Ether", "Tether", "Hyperliquid", "USD Coin"];
  // Twice, so a long name faces left as well as right.
  chart.update(
    [...names, ...names.map((n) => `${n}s`)].map((label, i) => ({
      label,
      value: i + 1,
    })),
  );
  for (const t of chart.querySelectorAll<SVGTextElement>(
    "text.radial-bar-label",
  )) {
    const at = /translate\(([-\d.e]+)/.exec(t.getAttribute("transform")!)!;
    const size = parseFloat(t.style.fontSize);
    expect(size).toBeGreaterThanOrEqual(7);
    expect(
      Math.abs(Number(at[1])) + textWidthAt(t.textContent!, size),
    ).toBeLessThanOrEqual(width / 2 + 1e-6);
  }
});
