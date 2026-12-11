import barChart from "@charts/barChart";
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
