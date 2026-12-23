import parallelCoordinates from "@charts/records/parallelCoordinates";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedRecords, records } from "./records";

describeChartContract(
  "parallelCoordinates",
  parallelCoordinates,
  {
    data: records,
    changed: changedRecords,
    empty: { fields: [], rows: [] },
    marks: "path.pc-line",
  },
  testOptions,
);

const make = (width = 400, height = 300) =>
  parallelCoordinates({ width, height, ...testOptions });

/** The points of a line's path, as [x, y] pairs. */
const pointsOf = (chart: Element, label: string) => {
  const path = Array.from(chart.querySelectorAll("path.pc-line")).find((p) =>
    p.querySelector("title")!.textContent!.startsWith(label),
  )!;
  return Array.from(
    path.getAttribute("d")!.matchAll(/[ML]([-\d.e]+),([-\d.e]+)/g),
    (m) => [Number(m[1]), Number(m[2])],
  );
};

test("draws an axis per field, in field order, titled with name and unit", () => {
  const chart = make();
  chart.update(records);
  const titles = Array.from(
    chart.querySelectorAll("g.pc-axis text.axis-title"),
    (t) => Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
  );
  expect(titles).toEqual([
    ["Height", "cm"],
    ["Weight", "kg"],
    ["Age"],
    ["Fit", "%"],
  ]);
  const xs = Array.from(chart.querySelectorAll("g.pc-axis"), (g) =>
    Number(/translate\(([-\d.e]+)/.exec(g.getAttribute("transform")!)![1]),
  );
  expect(xs[0]).toBeLessThan(xs[1]);
  expect(xs[1]).toBeLessThan(xs[2]);
  expect(xs[2]).toBeLessThan(xs[3]);
});

test("draws a line per row through its value on each axis", () => {
  const chart = make();
  chart.update(records);
  expect(chart.querySelectorAll("path.pc-line")).toHaveLength(3);
  const bob = pointsOf(chart, "Bob");
  const cy = pointsOf(chart, "Cy");
  expect(bob).toHaveLength(4);
  // Bob is tallest and oldest, so higher on those axes (smaller y).
  expect(bob[0][1]).toBeLessThan(cy[0][1]);
  expect(bob[2][1]).toBeLessThan(cy[2][1]);
  // Cy is heavier than Ann.
  expect(cy[1][1]).toBeLessThan(pointsOf(chart, "Ann")[1][1]);
});

test("gives each line its row's values as hover text and its own color", () => {
  const chart = make();
  chart.update(records);
  const lines = Array.from(chart.querySelectorAll("path.pc-line"));
  expect(lines[0].querySelector("title")!.textContent).toBe(
    "Ann\nHeight: 170 cm\nWeight: 60 kg\nAge: 30\nFit: 80%",
  );
  expect(new Set(lines.map((l) => l.getAttribute("data-series"))).size).toBe(3);
});

test("names the rows at the right, apart, and leaves names out when narrow", () => {
  const chart = make();
  chart.update(records);
  const names = Array.from(chart.querySelectorAll("text.series-name"));
  expect(names.map((n) => n.textContent).sort()).toEqual(["Ann", "Bob", "Cy"]);
  const ys = names
    .map((n) => Number(n.getAttribute("y")))
    .sort((a, b) => a - b);
  for (let i = 1; i < ys.length; i++) {
    expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(11);
  }
  const narrow = make(120);
  narrow.update(records);
  expect(narrow.querySelectorAll("text.series-name")).toHaveLength(0);
});

test("writes only the ends of each axis when the axes are close", () => {
  const ticksOf = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return chart.querySelectorAll("g.pc-axis")[0].querySelectorAll(".tick")
      .length;
  };
  expect(ticksOf(400)).toBeGreaterThan(2);
  expect(ticksOf(110)).toBe(2);
});

test("puts titles on more rows when they are wider than the axes' spacing", () => {
  const rowsOf = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return new Set(
      Array.from(chart.querySelectorAll("text.axis-title"), (t) =>
        t.getAttribute("y"),
      ),
    ).size;
  };
  expect(rowsOf(400)).toBe(1);
  expect(rowsOf(110)).toBeGreaterThan(1);
});

test("shortens the titles, units first, when in full they need more than 2 rows", () => {
  const titlesAt = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return Array.from(chart.querySelectorAll("text.axis-title"), (t) =>
      Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
    );
  };
  const full = records.fields.map((f) =>
    f.unit ? [f.name, f.unit] : [f.name],
  );
  expect(titlesAt(600)).toEqual(full);
  const narrow = titlesAt(120).flat();
  for (const f of records.fields)
    if (f.unit) expect(narrow).not.toContain(f.unit);
});
