import groupedBar from "@charts/series/groupedBar";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { emptySeries, quarters, quartersChanged, weeks } from "./series";

describeChartContract(
  "groupedBar",
  groupedBar,
  {
    data: quarters,
    changed: quartersChanged,
    empty: emptySeries,
    marks: "rect.series-bar",
  },
  testOptions,
);

const make = () => groupedBar({ width: 300, height: 300, ...testOptions });

test("draws a group per x with a bar per series, side by side", () => {
  const chart = make();
  chart.update(quarters);
  const groups = chart.querySelectorAll("g.bar-group");
  expect(groups).toHaveLength(3);
  const bars = Array.from(groups[0].querySelectorAll("rect.series-bar"));
  expect(bars.map((b) => b.getAttribute("data-series"))).toEqual(["1", "2"]);
  const [a, b] = bars.map((r) => Number(r.getAttribute("x")));
  expect(b).toBeGreaterThan(a);
  // Apples (30) is taller than Figs (10) in Q1.
  const [ha, hb] = bars.map((r) => Number(r.getAttribute("height")));
  expect(ha).toBeCloseTo(hb * 3, 0);
});

test("names the series in a key, and each bar in its hover text", () => {
  const chart = make();
  chart.update(quarters);
  expect(
    Array.from(chart.querySelectorAll(".key-entry text"), (t) => t.textContent),
  ).toEqual(["Apples", "Figs"]);
  const titles = Array.from(
    chart.querySelectorAll("rect.series-bar title"),
    (t) => t.textContent,
  );
  expect(titles).toContain("Figs, Q2: 18");
});

test("labels dates as dates", () => {
  const chart = make();
  chart.update(weeks);
  expect(chart.querySelectorAll("g.bar-group")).toHaveLength(3);
  const ticks = Array.from(
    chart.querySelectorAll(".tick text"),
    (t) => t.textContent!,
  );
  expect(ticks.some((t) => /Jan/.test(t))).toBe(true);
});
