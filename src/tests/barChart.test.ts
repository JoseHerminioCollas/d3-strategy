import barChart from "@charts/labelled/barChart";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const fruit = [
  { label: "Apples", value: 3 },
  { label: "Bananas", value: 5 },
  { label: "Cherries", value: 1 },
];

describeChartContract(
  "barChart",
  barChart,
  {
    data: fruit,
    changed: fruit.map((d) => ({ ...d, value: d.value * 2 })),
    empty: [],
    marks: "rect.bar",
  },
  testOptions,
);

const make = () => barChart({ width: 300, height: 300, ...testOptions });

test("draws one bar per value, labelled on the axis", () => {
  const chart = make();
  chart.update(fruit);
  expect(chart.querySelectorAll("rect.bar")).toHaveLength(3);
  const ticks = Array.from(
    chart.querySelectorAll(".tick text"),
    (t) => t.textContent,
  );
  expect(ticks).toEqual(
    expect.arrayContaining(["Apples", "Bananas", "Cherries"]),
  );
});

test("keeps a bar's node when its value changes", () => {
  const chart = make();
  chart.update(fruit);
  const bananas = chart.querySelectorAll("rect.bar")[1];
  chart.update([fruit[1], { label: "Apples", value: 9 }]);
  expect(chart.querySelectorAll("rect.bar")).toHaveLength(2);
  expect(chart.querySelector("rect.bar")).toBe(bananas);
});

test("draws negative values below the zero line, inside the plot area", () => {
  const margin = 30;
  const chart = barChart({ width: 300, height: 300, ...testOptions, margin });
  chart.update([
    { label: "a", value: -20 },
    { label: "b", value: 40 },
  ]);
  const [neg, pos] = Array.from(chart.querySelectorAll("rect.bar"), (r) => ({
    y: Number(r.getAttribute("y")),
    height: Number(r.getAttribute("height")),
  }));
  // The negative bar starts where the positive one ends: at zero.
  expect(neg.y).toBeCloseTo(pos.y + pos.height);
  for (const { y, height } of [neg, pos]) {
    expect(height).toBeGreaterThan(0);
    expect(y).toBeGreaterThanOrEqual(margin);
    expect(y + height).toBeLessThanOrEqual(300 - margin);
  }
});

test("formats axis numbers for the locale option", () => {
  const ticksOf = (locale: string) => {
    const chart = barChart({ width: 300, height: 300, ...testOptions, locale });
    chart.update([{ label: "a", value: 5000 }]);
    return Array.from(
      chart.querySelectorAll(".tick text"),
      (t) => t.textContent,
    );
  };
  expect(ticksOf("en-US")).toContain("5,000");
  expect(ticksOf("de-DE")).toContain("5.000");
});

test("writes each value at its bar, keyed like the bars", () => {
  const chart = make();
  chart.update(fruit);
  const texts = Array.from(chart.querySelectorAll("text.bar-value"));
  expect(texts.map((t) => t.textContent)).toEqual(["3", "5", "1"]);
  chart.update([fruit[1], fruit[0]]);
  expect(chart.querySelector("text.bar-value")).toBe(texts[1]);
});

const letters = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (label, i) => ({
  label,
  value: 1000 + i,
}));

test("writes the values only when all fit their bars, and each as hover text", () => {
  const chart = barChart({ width: 240, height: 240, ...testOptions });
  chart.update(letters);
  const shown = Array.from(chart.querySelectorAll("text.bar-value")).filter(
    (t) => t.getAttribute("display") !== "none",
  );
  expect(shown).toHaveLength(0);
  expect(chart.querySelectorAll("rect.bar title")[4].textContent).toBe(
    "E: 1,004",
  );
  // Wide enough, every value is written.
  chart.update(fruit);
  for (const t of chart.querySelectorAll("text.bar-value"))
    expect(t.getAttribute("display")).toBeNull();
});

test("writes every k-th axis label when they would touch", () => {
  const labelsAt = (width: number) => {
    const chart = barChart({ width, height: 240, ...testOptions });
    chart.update(letters);
    return Array.from(
      chart.querySelectorAll(".tick text"),
      (t) => t.textContent,
    ).filter((t) => /^[A-Z]$/.test(t ?? ""));
  };
  expect(labelsAt(240)).toEqual(Array.from("ACEGIKMOQSUWY"));
  expect(labelsAt(600)).toHaveLength(26);
});

test("widens the left margin when the axis's numbers need the room", () => {
  const axisAt = (value: number) => {
    const chart = make();
    chart.update([{ label: "Bitcoin", value }]);
    const axis = Array.from(chart.querySelectorAll("svg > g")).at(-1)!;
    const at = /translate\(([\d.]+)/.exec(axis.getAttribute("transform")!)!;
    const bar = chart.querySelector("rect.bar")!;
    expect(Number(bar.getAttribute("x"))).toBeGreaterThan(Number(at[1]));
    return Number(at[1]);
  };
  expect(axisAt(90)).toBe(testOptions.margin);
  expect(axisAt(1000)).toBeGreaterThan(testOptions.margin);
});
