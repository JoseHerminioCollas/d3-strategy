import radar from "@charts/records/radar";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedRecords, records } from "./records";

describeChartContract(
  "radar",
  radar,
  {
    data: records,
    changed: changedRecords,
    empty: { fields: [], rows: [] },
    marks: "path.radar-area",
  },
  testOptions,
);

const make = (width = 400, height = 400) =>
  radar({ width, height, ...testOptions });

/** The corners of a row's shape, as [x, y] from the centre. */
const cornersOf = (chart: Element, label: string) => {
  const path = Array.from(chart.querySelectorAll("path.radar-area")).find((p) =>
    p.querySelector("title")!.textContent!.startsWith(label),
  )!;
  return Array.from(
    path.getAttribute("d")!.matchAll(/[ML]([-\d.e]+),([-\d.e]+)/g),
    (m) => [Number(m[1]), Number(m[2])],
  );
};

const distance = ([x, y]: number[]) => Math.hypot(x, y);

test("draws a spoke per field, clockwise from the top, titled with name and unit", () => {
  const chart = make();
  chart.update(records);
  const spokes = Array.from(chart.querySelectorAll("line.radar-spoke"), (l) => [
    Number(l.getAttribute("x2")),
    Number(l.getAttribute("y2")),
  ]);
  expect(spokes).toHaveLength(4);
  // Top, right, bottom, left.
  expect(spokes[0][0]).toBeCloseTo(0);
  expect(spokes[0][1]).toBeLessThan(0);
  expect(spokes[1][0]).toBeGreaterThan(0);
  expect(spokes[2][1]).toBeGreaterThan(0);
  expect(spokes[3][0]).toBeLessThan(0);
  const titles = Array.from(chart.querySelectorAll("text.axis-title"), (t) =>
    Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
  );
  expect(titles).toEqual([
    ["Height", "cm"],
    ["Weight", "kg"],
    ["Age"],
    ["Fit", "%"],
  ]);
  expect(chart.querySelectorAll("path.radar-ring")).toHaveLength(5);
});

test("draws a shape per row, further out on a spoke for a larger value", () => {
  const chart = make();
  chart.update(records);
  const bob = cornersOf(chart, "Bob");
  const cy = cornersOf(chart, "Cy");
  expect(bob).toHaveLength(4);
  // Bob is taller than Cy; Cy is fitter than Bob.
  expect(distance(bob[0])).toBeGreaterThan(distance(cy[0]));
  expect(distance(cy[3])).toBeGreaterThan(distance(bob[3]));
  // The smallest value is near the centre, not on it.
  expect(distance(cy[0])).toBeGreaterThan(0);
});

test("names each row in a key, in its shape's color, with values on hover", () => {
  const chart = make();
  chart.update(records);
  const entries = Array.from(chart.querySelectorAll("g.key-entry"));
  expect(entries.map((e) => e.textContent)).toEqual(["Ann", "Bob", "Cy"]);
  const shapes = Array.from(chart.querySelectorAll("path.radar-area"));
  expect(shapes.map((s) => s.getAttribute("data-series"))).toEqual(
    entries.map((e) => e.getAttribute("data-series")),
  );
  expect(shapes[0].querySelector("title")!.textContent).toBe(
    "Ann\nHeight: 170 cm\nWeight: 60 kg\nAge: 30\nFit: 80%",
  );
});

test("keeps the radar and its titles inside the chart", () => {
  for (const [w, h] of [
    [240, 240],
    [600, 300],
  ]) {
    const chart = make(w, h);
    chart.update(records);
    const spokes = chart.querySelectorAll("line.radar-spoke");
    const radius = Math.hypot(
      Number(spokes[0].getAttribute("x2")),
      Number(spokes[0].getAttribute("y2")),
    );
    expect(radius).toBeGreaterThan(0);
    expect(radius).toBeLessThan(Math.min(w, h) / 2);
  }
});
