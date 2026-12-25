// src/tests/histogram.test.ts
import * as d3 from "d3";
import histogram from "@charts/numbers/histogram";
import { describeChartContract } from "./chartContract";
import { histogramOptions } from "./options";

describeChartContract(
  "histogram",
  histogram,
  {
    data: [1, 2, 2, 3, 8],
    changed: [1, 3, 3, 3, 8],
    empty: [],
    marks: "rect.bin",
  },
  histogramOptions,
);

test("draws one bar per bin and updates in place", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 2, 3, 8]);
  const first = chart.querySelectorAll("rect.bin");
  expect(first.length).toBeGreaterThan(0);

  chart.update([1, 3, 3, 3, 8]);
  expect(chart.querySelector("rect.bin")).toBe(first[0]); // same node, not rebuilt
});

test("the thresholds option changes the number of bins", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40];
  chart.update(data, { ...histogramOptions, thresholds: 2 });
  const coarse = chart.querySelectorAll("rect.bin").length;
  chart.update(data, { ...histogramOptions, thresholds: 20 });
  expect(chart.querySelectorAll("rect.bin").length).toBeGreaterThan(coarse);
});

test("resize keeps the bars and redraws them at the new size", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 2, 3, 8]);
  const bar = chart.querySelector("rect.bin")!;
  const before = Number(bar.getAttribute("width"));

  chart.resize?.({ width: 600, height: 300 });
  expect(chart.querySelector("rect.bin")).toBe(bar);
  expect(Number(bar.getAttribute("width"))).toBeGreaterThan(before);
});

test("titles the y axis from the yLabel option", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 3]);
  expect(chart.querySelector("text.axis-title")!.textContent).toBe("Count");
  chart.update([1, 2, 3], { ...histogramOptions, yLabel: "Frequency" });
  expect(chart.querySelector("text.axis-title")!.textContent).toBe("Frequency");
});

test("leaves a gap between neighboring bars", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const bars = Array.from(chart.querySelectorAll("rect.bin"), (r) => ({
    x: Number(r.getAttribute("x")),
    width: Number(r.getAttribute("width")),
  }));
  for (let i = 1; i < bars.length; i++)
    expect(bars[i].x - (bars[i - 1].x + bars[i - 1].width)).toBeCloseTo(2);
});

test("ends the last bin at the largest value's nice tick, not past it", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  // Values from 0 to 100.
  chart.update([0, 1, 1, 1, 1, 20, 2, 90, 4, 6, 4, 4, 60, 100]);
  expect(chart.querySelectorAll("rect.bin")).toHaveLength(5);
  const ticks = Array.from(
    chart.querySelectorAll(".tick text"),
    (t) => t.textContent,
  );
  expect(ticks).toContain("100");
  expect(ticks).not.toContain("120");
});

test("a shorter axis has fewer ticks, so its numbers keep their room", () => {
  const data = d3.range(200).map((i) => (i * 37) % 101);
  const ticksAt = (height: number) => {
    const chart = histogram({ width: 300, height, ...histogramOptions });
    chart.update(data);
    const axes = chart.querySelectorAll("svg > g");
    return Array.from(axes, (g) => g.querySelectorAll(".tick").length);
  };
  const tall = ticksAt(600);
  const short = ticksAt(180);
  expect(Math.max(...short)).toBeLessThan(Math.max(...tall));
});

test("gives each bin its range and count as hover text", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 2, 3, 8]);
  const titles = Array.from(
    chart.querySelectorAll("rect.bin > title"),
    (t) => t.textContent,
  );
  expect(titles.length).toBeGreaterThan(0);
  for (const t of titles)
    expect(t).toMatch(/^[\d.,-]+(–| to )[\d.,-]+: \d+ values?$/);
  const counts = titles.map((t) => Number(/: (\d+)/.exec(t!)![1]));
  expect(counts.reduce((a, b) => a + b, 0)).toBe(5);
});

test.each([
  [[5]],
  [[1, 2, 2, 9]],
  [[1, 2, 2, 2, 9]],
  [d3.range(200).map((i) => (i * 37) % 101)],
])("counts in whole numbers up the y axis", (data) => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update(data);
  const yAxis = chart.querySelectorAll("svg > g")[2];
  const ticks = Array.from(
    yAxis.querySelectorAll(".tick text"),
    (t) => t.textContent!,
  );
  expect(ticks.length).toBeGreaterThan(1);
  for (const t of ticks) expect(t).toMatch(/^\d+$/);
});
