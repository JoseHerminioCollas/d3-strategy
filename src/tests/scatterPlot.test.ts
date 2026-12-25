import { textWidthAt } from "@charts/core/labelParts";
import scatterPlot, { sizeKeyValues } from "@charts/points/scatterPlot";
import { describeChartContract } from "./chartContract";
import { scatterOptions } from "./options";
import { movedPoints, placeOf, points } from "./points";

describeChartContract(
  "scatterPlot",
  scatterPlot,
  { data: points, changed: movedPoints, empty: [], marks: "circle.point" },
  scatterOptions,
);

const make = (sized = false) =>
  scatterPlot({ width: 300, height: 300, ...scatterOptions, sized });

const byLabel = (chart: Element) =>
  Object.fromEntries(
    Array.from(chart.querySelectorAll("circle.point"), (c) => [
      // The label: up to a colon, or the end of the first line.
      c.querySelector("title")!.textContent!.split(/[:\n]/)[0],
      c,
    ]),
  );

test("places each point by x to the right and y upward, inside the plot", () => {
  const chart = make();
  chart.update(points);
  const at = byLabel(chart);
  expect(placeOf(at.Small)[0]).toBeGreaterThan(placeOf(at.Big)[0]);
  // Larger y is higher up, so a smaller cy.
  expect(placeOf(at.Other)[1]).toBeLessThan(placeOf(at.Mid)[1]);
  for (const c of Object.values(at)) {
    const [x, y] = placeOf(c);
    expect(x).toBeGreaterThanOrEqual(scatterOptions.margin);
    expect(x).toBeLessThanOrEqual(300 - scatterOptions.margin);
    expect(y).toBeGreaterThanOrEqual(scatterOptions.margin);
    expect(y).toBeLessThanOrEqual(300 - scatterOptions.margin);
  }
  expect(at.Mid.querySelector("title")!.textContent).toBe("Mid: 5, 20 (25)");
});

test("as a scatter plot, draws every point the same size, with no labels", () => {
  const chart = make();
  chart.update(points);
  const radii = new Set(
    Array.from(chart.querySelectorAll("circle.point"), (c) =>
      c.getAttribute("r"),
    ),
  );
  expect(radii.size).toBe(1);
  expect(chart.querySelectorAll("text.point-label")).toHaveLength(0);
});

test("as a bubble chart, gives each point an area that grows with its size", () => {
  const chart = make(true);
  chart.update(points);
  const r = (label: string) => Number(byLabel(chart)[label].getAttribute("r"));
  // Area grows with size, so the radius with its square root.
  expect(r("Big") / r("Mid")).toBeCloseTo(2);
  expect(r("Mid") / r("Small")).toBeCloseTo(2.5);
  // Largest first, so the small ones are drawn on top.
  const order = Array.from(chart.querySelectorAll("circle.point"), (c) =>
    Number(c.getAttribute("r")),
  );
  expect(order).toEqual([...order].sort((a, b) => b - a));
});

test("as a bubble chart, writes a label in its bubble where it fits, else beside it", () => {
  const chart = make(true);
  chart.update(points);
  const at = byLabel(chart);
  const label = (name: string) =>
    Array.from(chart.querySelectorAll("text.point-label")).find(
      (t) => t.textContent === name,
    )!;
  const centre = (name: string) => [
    Number(at[name].getAttribute("cx")),
    Number(at[name].getAttribute("cy")),
  ];
  const textAt = (name: string) => [
    Number(label(name).getAttribute("x")),
    Number(label(name).getAttribute("y")),
  ];
  // "Big" fits in its bubble; "Small" is written beside its own.
  expect(textAt("Big")).toEqual(centre("Big"));
  expect(label("Small")).toBeDefined();
  const [sx, sy] = textAt("Small");
  const [cx, cy] = centre("Small");
  const r = Number(at.Small.getAttribute("r"));
  expect(Math.hypot(sx - cx, sy - cy)).toBeGreaterThan(r);
});

test("on a log x scale, spaces equal ratios equally", () => {
  const chart = scatterPlot({
    width: 300,
    height: 300,
    ...scatterOptions,
    xScale: "log",
  });
  chart.update([
    { x: 1, y: 1, label: "one" },
    { x: 10, y: 1, label: "ten" },
    { x: 100, y: 1, label: "hundred" },
    { x: 0, y: 1, label: "zero" },
  ]);
  const at = byLabel(chart);
  const x = (label: string) => placeOf(at[label])[0];
  expect(x("ten") - x("one")).toBeCloseTo(x("hundred") - x("ten"));
  // A point at zero has no place on a log scale: it sits at the left end.
  expect(x("zero")).toBeCloseTo(scatterOptions.margin + 3.5);
});

const labelled = {
  xLabel: "Income (k$)",
  yLabel: "Life (years)",
  sizeLabel: "People (M)",
};

test("titles the axes and names each value in the hover text", () => {
  const chart = scatterPlot({
    width: 300,
    height: 300,
    ...scatterOptions,
    ...labelled,
  });
  chart.update(points);
  const titles = Array.from(
    chart.querySelectorAll("text.axis-title"),
    (t) => t.textContent,
  );
  expect(titles).toEqual(["Income (k$)", "Life (years)"]);
  expect(byLabel(chart).Mid.querySelector("title")!.textContent).toBe(
    "Mid\nIncome (k$): 5\nLife (years): 20\nPeople (M): 25",
  );
  // The x title has room of its own under the axis's numbers.
  const bottom = Math.max(
    ...Array.from(chart.querySelectorAll("circle.point"), (c) =>
      Number(c.getAttribute("cy")),
    ),
  );
  expect(bottom).toBeLessThan(300 - scatterOptions.margin - 12 + 1e-6);
});

test("drops the titles when the next options have none", () => {
  const chart = scatterPlot({
    width: 300,
    height: 300,
    ...scatterOptions,
    ...labelled,
  });
  chart.update(points);
  chart.update(points, scatterOptions);
  expect(chart.querySelectorAll("text.axis-title")).toHaveLength(0);
  expect(byLabel(chart).Mid.querySelector("title")!.textContent).toBe(
    "Mid: 5, 20 (25)",
  );
});

describe("the bubble chart's size key", () => {
  const sizedPoints = [
    { x: 1, y: 1, size: 1400, label: "Big" },
    { x: 2, y: 2, size: 50, label: "Mid" },
    { x: 3, y: 3, size: 5, label: "Small" },
  ];

  test("gives round sizes as circles at the bubbles' scale, under its title", () => {
    const chart = scatterPlot({
      width: 300,
      height: 300,
      ...scatterOptions,
      sized: true,
      sizeLabel: "Population (millions)",
    });
    chart.update(sizedPoints);
    const key = chart.querySelector("g.size-key")!;
    const values = Array.from(
      key.querySelectorAll("text.size-key-value"),
      (t) => Number(t.textContent),
    );
    expect(values.length).toBeGreaterThan(0);
    // Each circle has the radius a bubble of its value would have: the
    // largest bubble's radius times the square root of the share.
    const big = Number(chart.querySelector("circle.bubble")!.getAttribute("r"));
    Array.from(key.querySelectorAll("circle")).forEach((c, i) => {
      const r = Number(c.getAttribute("r"));
      expect(r).toBeCloseTo(big * Math.sqrt(values[i] / 1400));
      expect(r).toBeLessThanOrEqual(9);
    });
    expect(key.querySelector("text.key-title")!.textContent).toBe(
      "Population (millions)",
    );
  });

  test("wraps a title too long for a small chart, inside its left edge", () => {
    const chart = scatterPlot({
      width: 240,
      height: 240,
      ...scatterOptions,
      margin: 30,
      sized: true,
      sizeLabel: "Market Capitalization (billion US$)",
    });
    chart.update(sizedPoints);
    const key = chart.querySelector("g.size-key")!;
    const titles = Array.from(key.querySelectorAll("text.key-title"));
    expect(titles.map((t) => t.textContent)).toEqual([
      "Market Capitalization",
      "(billion US$)",
    ]);
    for (const t of titles) {
      const size = parseFloat((t as SVGTextElement).style.fontSize) || 10;
      const right = placeOf(key)[0] + Number(t.getAttribute("x"));
      const left = right - textWidthAt(t.textContent!, size);
      expect(left).toBeGreaterThanOrEqual(0);
      const middle = placeOf(key)[1] + Number(t.getAttribute("y"));
      expect(middle - size / 2).toBeGreaterThanOrEqual(0);
    }
  });

  test("is not drawn for plain dots", () => {
    const chart = make();
    chart.update(sizedPoints);
    expect(chart.querySelector("g.size-key")!.getAttribute("display")).toBe(
      "none",
    );
  });
});

test("as a bubble chart of points without sizes, draws dots and no size key", () => {
  const unsized = points.map(({ x, y, label }) => ({ x, y, label }));
  const chart = make(true);
  chart.update(unsized);
  const key = chart.querySelector("g.size-key")!;
  expect(key.getAttribute("display")).toBe("none");
  expect(key.querySelectorAll("circle, text")).toHaveLength(0);
  const plain = make();
  plain.update(unsized);
  const radii = (c: Element) =>
    Array.from(c.querySelectorAll("circle.point"), (d) => d.getAttribute("r"));
  expect(radii(chart)).toEqual(radii(plain));
  // Their names are still written.
  expect(chart.querySelectorAll("g.point-labels text").length).toBeGreaterThan(
    0,
  );
});

test("size key values: round, each a quarter of the area or less of the one before, all fitting the line", () => {
  const area = (most: number, largest: number) => (v: number) =>
    largest * Math.sqrt(v / most);
  // 100 has radius 8; 20, a fifth of its area, 3.6; 5 would be under 2.
  expect(sizeKeyValues(1400, area(1400, 30))).toEqual([20, 100]);
  expect(sizeKeyValues(0.3, area(0.3, 30))).toEqual([0.005, 0.02]);
  expect(sizeKeyValues(0, area(1, 30))).toEqual([]);
});

test("a bubble chart's axes run along the whole plot, under its y title", () => {
  const chart = scatterPlot({
    width: 400,
    height: 300,
    ...scatterOptions,
    sized: true,
    yLabel: "Life (years)",
  });
  const data = [
    { x: 1, y: 50, size: 4, label: "Low" },
    { x: 9, y: 80, size: 9, label: "High" },
  ];
  chart.update(data);
  const yAxis = chart.querySelector(".axis-label")!.parentElement!;
  const [, titleY] = /,([-\d.]+)\)/.exec(
    yAxis.querySelector(".axis-label")!.getAttribute("transform")!,
  )!;
  const ends = yAxis
    .querySelector("path.domain")!
    .getAttribute("d")!
    .match(/-?[\d.]+/g)!
    .map(Number);
  expect(Math.min(...ends.slice(1)) - Number(titleY)).toBeLessThan(15);
  // The numbers still tell the truth: a tick is level with a point there.
  const tick = [...yAxis.querySelectorAll(".tick")].find(
    (t) => t.textContent === "80",
  )!;
  const [, tickY] = /,([-\d.]+)\)/.exec(tick.getAttribute("transform")!)!;
  const high = Number(byLabel(chart).High.getAttribute("cy"));
  expect(Math.abs(high - Number(tickY))).toBeLessThan(1);
});
