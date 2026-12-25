import heatmap from "@charts/matrix/heatmap";
import { describeChartContract } from "./chartContract";
import { heatmapOptions } from "./options";
import { changedTable, table } from "./points";

describeChartContract(
  "heatmap",
  heatmap,
  {
    data: table,
    changed: changedTable,
    empty: { names: [], values: [] },
    marks: "g.heat-cell",
  },
  heatmapOptions,
);

const make = () => heatmap({ width: 300, height: 300, ...heatmapOptions });

const cellOf = (chart: Element, from: string, to: string) =>
  Array.from(chart.querySelectorAll("g.heat-cell")).find((g) =>
    g.querySelector("title")!.textContent!.startsWith(`${from} → ${to}:`),
  )!;

test("draws a cell per pair, shaded from the smallest value to the largest", () => {
  const chart = make();
  chart.update(table);
  expect(chart.querySelectorAll("g.heat-cell")).toHaveLength(9);
  expect(cellOf(chart, "Bob", "Cy").querySelector("title")!.textContent).toBe(
    "Bob → Cy: 4",
  );
  expect(cellOf(chart, "Cy", "Bob").getAttribute("data-level")).toBe("1");
  expect(cellOf(chart, "Cy", "Cy").getAttribute("data-level")).toBe("5");
  expect(cellOf(chart, "Cy", "Cy").classList.contains("dark")).toBe(true);
  expect(cellOf(chart, "Cy", "Bob").classList.contains("dark")).toBe(false);
});

test("puts a row's cells in a row and a column's in a column", () => {
  const chart = make();
  chart.update(table);
  const at = (from: string, to: string) =>
    /translate\(([-\d.e]+),([-\d.e]+)\)/
      .exec(cellOf(chart, from, to).getAttribute("transform")!)!
      .slice(1)
      .map(Number);
  expect(at("Ann", "Bob")[1]).toBe(at("Ann", "Cy")[1]);
  expect(at("Ann", "Bob")[0]).toBe(at("Cy", "Bob")[0]);
  expect(at("Bob", "Ann")[1]).toBeGreaterThan(at("Ann", "Ann")[1]);
});

test("names the rows and columns, with hover text, and writes the values", () => {
  const chart = make();
  chart.update(table);
  const texts = (s: string) =>
    Array.from(chart.querySelectorAll(s), (t) => t.textContent);
  expect(texts("text.matrix-row")).toEqual(["Ann", "Bob", "Cy"]);
  expect(texts("text.matrix-column")).toEqual(["Ann", "Bob", "Cy"]);
  expect(texts("g.heat-cell text")).toContain("8");
  expect(texts("g.name-label title")).toEqual([
    ...["Ann", "Bob", "Cy"],
    ...["Ann", "Bob", "Cy"],
  ]);
});

const translateOf = (el: Element) =>
  /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(el.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
const keyOf = (chart: Element) => chart.querySelector("g.level-key")!;

test("a key under the grid gives the five levels, smallest to largest value", () => {
  const chart = make();
  chart.update(table);
  const key = keyOf(chart);
  expect(
    Array.from(key.querySelectorAll("rect"), (r) =>
      r.getAttribute("data-level"),
    ),
  ).toEqual(["1", "2", "3", "4", "5"]);
  expect(
    Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  ).toEqual(["0", "9"]);
  chart.update(changedTable);
  expect(
    Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  ).toEqual(["1", "10"]);
});

test("the key sits under the grid, inside the chart, and is hidden with no data", () => {
  const chart = make();
  chart.update(table);
  const [, keyY] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(keyOf(chart).getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  const [, top] = translateOf(chart.querySelector("g")!);
  const last = chart.querySelector(".heat-cell:last-child")!;
  const bottom =
    top +
    translateOf(last)[1] +
    Number(last.querySelector("rect")!.getAttribute("height"));
  expect(keyY).toBeGreaterThan(bottom);
  expect(keyY).toBeLessThan(300);
  chart.update({ names: [], values: [] });
  expect(keyOf(chart).getAttribute("display")).toBe("none");
});
