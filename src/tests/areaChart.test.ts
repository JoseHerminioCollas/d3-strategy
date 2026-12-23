import areaChart from "@charts/dated/areaChart";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const day = (d: number) => new Date(2017, 3, d);
const quality = [
  { date: day(18), value: 2.8 },
  { date: day(19), value: 2.9 },
  { date: day(20), value: 2.7 },
];

describeChartContract(
  "areaChart",
  areaChart,
  {
    data: quality,
    changed: quality.map((d) => ({ ...d, value: d.value + 1 })),
    empty: [],
    marks: "path.area",
  },
  testOptions,
);

const make = () => areaChart({ width: 300, height: 300, ...testOptions });

/** The y of each point a path's outline passes through. */
const ysOf = (path: Element) =>
  Array.from(
    path.getAttribute("d")!.matchAll(/[ML,]?([-\d.e]+),([-\d.e]+)/g),
  ).map((m) => Number(m[2]));

test("draws one area with a line along its top", () => {
  const chart = make();
  chart.update(quality);
  expect(chart.querySelectorAll("path.area")).toHaveLength(1);
  expect(chart.querySelectorAll("path.area-line")).toHaveLength(1);
});

test("fills down to zero, which the y axis always includes", () => {
  const chart = make();
  chart.update(quality);
  // Zero is the bottom of the plot, at height - margin.
  const bottom = 300 - testOptions.margin;
  expect(Math.max(...ysOf(chart.querySelector("path.area")!))).toBeCloseTo(
    bottom,
  );
  const ticks = Array.from(
    chart.querySelectorAll(".tick text"),
    (t) => t.textContent,
  );
  expect(ticks).toContain("0.0");
});

test("draws values in date order whatever order they come in", () => {
  const sorted = make();
  sorted.update(quality);
  const shuffled = make();
  shuffled.update([quality[2], quality[0], quality[1]]);
  expect(shuffled.querySelector("path.area")!.getAttribute("d")).toBe(
    sorted.querySelector("path.area")!.getAttribute("d"),
  );
});

describe("when the number of points changes", () => {
  const four = [...quality, { date: day(21), value: 3.1 }];
  // These charts move, and jsdom can't run D3's transitions (it has no
  // SVG transform lists), so each is destroyed after its test, which
  // stops its transitions before they start.
  const made: ReturnType<typeof areaChart>[] = [];
  afterEach(() => made.splice(0).forEach((chart) => chart.destroy()));
  const slow = () => {
    const chart = areaChart({
      width: 300,
      height: 300,
      ...testOptions,
      duration: 200,
    });
    made.push(chart);
    return chart;
  };
  const pathD = (chart: Element) =>
    chart.querySelector("path.area")!.getAttribute("d");
  /** The path as drawn at once, with no transition. */
  const drawn = (data: typeof quality) => {
    const chart = areaChart({ width: 300, height: 300, ...testOptions });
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
