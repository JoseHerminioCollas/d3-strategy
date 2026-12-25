import * as d3 from "d3";
import timeSeries from "@charts/dated/timeSeries";
import { describeChartContract } from "./chartContract";
import { timeSeriesOptions } from "./options";

const day = (d: number) => new Date(2017, 3, d);
const quality = [
  { date: day(18), value: 2.8 },
  { date: day(19), value: 2.9 },
  { date: day(20), value: 2.7 },
];

describeChartContract(
  "timeSeries",
  timeSeries,
  {
    data: quality,
    changed: quality.map((d) => ({ ...d, value: d.value + 1 })),
    empty: [],
    marks: "path.point",
  },
  timeSeriesOptions,
);

const make = () =>
  timeSeries({ width: 300, height: 300, ...timeSeriesOptions });

test("draws a line and one symbol per value, in date order", () => {
  const chart = make();
  chart.update([quality[2], quality[0], quality[1]]);
  expect(chart.querySelectorAll("path.line")).toHaveLength(1);
  const xs = Array.from(chart.querySelectorAll("path.point"), (p) =>
    Number(/translate\(([-\d.e]+)/.exec(p.getAttribute("transform")!)![1]),
  );
  expect(xs).toHaveLength(3);
  expect([...xs].sort((a, b) => a - b)).toEqual(xs);
});

test("the symbol option changes the symbols, and none removes them", () => {
  const chart = make();
  chart.update(quality, { ...timeSeriesOptions, symbol: "circle" });
  const circle = chart.querySelector("path.point")!.getAttribute("d");
  chart.update(quality, { ...timeSeriesOptions, symbol: "square" });
  expect(chart.querySelector("path.point")!.getAttribute("d")).not.toBe(circle);
  chart.update(quality, { ...timeSeriesOptions, symbol: "none" });
  expect(chart.querySelectorAll("path.point")).toHaveLength(0);
  expect(chart.querySelector("path.line")).not.toBeNull();
});

test("writes dates on the axis in the locale", () => {
  const ticks = (locale: string) => {
    const chart = timeSeries({
      width: 300,
      height: 300,
      ...timeSeriesOptions,
      locale,
    });
    chart.update(quality);
    return Array.from(
      chart.querySelectorAll(".tick text"),
      (t) => t.textContent,
    );
  };
  expect(ticks("en-US")).toContain("Apr 18, 2017");
  expect(ticks("de-DE")).toContain("18. Apr. 2017");
});

test("writes fewer dates on a narrow chart, so they do not overlap", () => {
  const twoWeeks = Array.from({ length: 14 }, (_, i) => ({
    date: day(18 + i),
    value: i,
  }));
  const ticks = (width: number) => {
    const chart = timeSeries({ width, height: 240, ...timeSeriesOptions });
    chart.update(twoWeeks);
    // The x axis is the first group in the SVG.
    return chart.querySelector("svg > g")!.querySelectorAll(".tick").length;
  };
  // At most one date per 70 px of plot width.
  expect(ticks(240)).toBeLessThanOrEqual(Math.floor((240 - 60) / 70) + 1);
  expect(ticks(600)).toBeGreaterThan(ticks(240));
});

describe("when the number of points changes", () => {
  const four = [...quality, { date: day(21), value: 3.1 }];
  // These charts move, and jsdom can't run D3's transitions (it has no
  // SVG transform lists), so each is destroyed after its test, which
  // stops its transitions before they start.
  const made: ReturnType<typeof timeSeries>[] = [];
  afterEach(() => made.splice(0).forEach((chart) => chart.destroy()));
  const slow = () => {
    const chart = timeSeries({
      width: 300,
      height: 300,
      ...timeSeriesOptions,
      duration: 200,
    });
    made.push(chart);
    return chart;
  };
  const pathD = (chart: Element) =>
    chart.querySelector("path.line")!.getAttribute("d");
  /** The path as drawn at once, with no transition. */
  const drawn = (data: typeof quality) => {
    const chart = timeSeries({ width: 300, height: 300, ...timeSeriesOptions });
    chart.update(data);
    return pathD(chart);
  };
  const raised = quality.map((d) => ({ ...d, value: d.value + 1 }));

  test("the path is redrawn at once rather than blended", () => {
    const chart = slow();
    chart.update(quality);
    chart.update(four);
    expect(pathD(chart)).toBe(drawn(four));
  });

  test("with the same number of points, the path still moves", () => {
    const chart = slow();
    chart.update(quality);
    const before = pathD(chart);
    chart.update(raised);
    expect(pathD(chart)).toBe(before);
  });
});

test("gives each date a band across the plot with its date and value as hover text", () => {
  const chart = make();
  chart.update(quality);
  const bands = Array.from(chart.querySelectorAll("rect.date-band"));
  expect(bands.map((b) => b.querySelector("title")!.textContent)).toEqual([
    "Apr 18, 2017: 2.8",
    "Apr 19, 2017: 2.9",
    "Apr 20, 2017: 2.7",
  ]);
  // Side by side, covering the plot's width without gaps.
  const edges = bands.map((b) => [
    Number(b.getAttribute("x")),
    Number(b.getAttribute("x")) + Number(b.getAttribute("width")),
  ]);
  expect(edges[0][1]).toBeCloseTo(edges[1][0]);
  expect(edges[1][1]).toBeCloseTo(edges[2][0]);
});

test("shrinks the symbols when the dates are close together", () => {
  const symbolOf = (count: number) => {
    const chart = make();
    chart.update(
      Array.from({ length: count }, (_, i) => ({ date: day(i), value: i % 7 })),
      { ...timeSeriesOptions, symbol: "circle" },
    );
    const d = chart.querySelector("path.point")!.getAttribute("d")!;
    return Number(/^M([\d.]+)/.exec(d)![1]);
  };
  expect(symbolOf(10)).toBe(symbolOf(3));
  expect(symbolOf(365)).toBeLessThan(symbolOf(10) / 2);
});

test("writes only the month and year when each tick starts a month", () => {
  const chart = timeSeries({ width: 600, height: 300, ...timeSeriesOptions });
  chart.update(
    d3
      .timeMonths(new Date(2025, 5, 1), new Date(2026, 5, 1))
      .map((date, value) => ({ date, value })),
    { ...timeSeriesOptions, locale: "en-US" },
  );
  const ticks = [...chart.querySelectorAll(".tick text")].map(
    (t) => t.textContent,
  );
  expect(ticks).toContain("Dec 2025");
});
