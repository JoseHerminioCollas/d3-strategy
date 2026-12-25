import adjacencyMatrix from "@charts/graph/adjacencyMatrix";
import { nameSize } from "@charts/core/labelParts";
import { describeChartContract } from "./chartContract";
import { adjacencyMatrixOptions as testOptions } from "./options";
import { changedGraph, emptyGraph, graph, translateOf } from "./trees";

describeChartContract(
  "adjacencyMatrix",
  adjacencyMatrix,
  {
    data: graph,
    changed: changedGraph,
    empty: emptyGraph,
    marks: "text.matrix-row",
  },
  testOptions,
);

const make = () => adjacencyMatrix({ width: 300, height: 300, ...testOptions });

test("names every row and column and fills a cell per link", () => {
  const chart = make();
  chart.update(graph);
  expect(
    Array.from(chart.querySelectorAll("text.matrix-row"), (t) => t.textContent),
  ).toEqual(["a", "b", "c", "d"]);
  expect(chart.querySelectorAll("text.matrix-column")).toHaveLength(4);
  const cells = Array.from(chart.querySelectorAll("rect.matrix-cell"));
  expect(cells.map((c) => c.querySelector("title")!.textContent)).toEqual([
    "a → b",
    "a → c",
    "c → d",
  ]);
});

test("puts a link's cell in its source's row and its target's column", () => {
  const chart = make();
  chart.update(graph);
  const [ab, ac] = Array.from(
    chart.querySelectorAll("rect.matrix-cell"),
    translateOf,
  );
  expect(ab[1]).toBe(ac[1]);
  expect(ac[0]).toBeGreaterThan(ab[0]);
});

const modules = {
  nodes: Array.from({ length: 21 }, (_, i) => ({ id: `module-${i}` })),
  links: [{ source: "module-0", target: "module-20" }],
};

test("draws a square grid with every name, at any size", () => {
  for (const [width, height] of [
    [240, 240],
    [360, 360],
    [600, 300],
  ]) {
    const chart = adjacencyMatrix({ width, height, ...testOptions });
    chart.update(modules);
    const grid = chart.querySelector("rect.matrix-grid")!;
    const side = Number(grid.getAttribute("width"));
    expect(Number(grid.getAttribute("height"))).toBe(side);
    const [x, y] = translateOf(chart.querySelector("g")!);
    expect(x + side).toBeLessThanOrEqual(width - testOptions.margin + 1e-6);
    expect(y + side).toBeLessThanOrEqual(height - testOptions.margin + 1e-6);
    const names = Array.from(
      chart.querySelectorAll("text.matrix-row, text.matrix-column"),
    );
    expect(names).toHaveLength(42);
    for (const name of names) expect(name.getAttribute("display")).toBeNull();
  }
});

test("writes names smaller when the rows are too thin for the name size", () => {
  const sizeAt = (width: number) => {
    const chart = adjacencyMatrix({ width, height: width, ...testOptions });
    chart.update(modules);
    return parseFloat(
      (chart.querySelector("text.matrix-row") as SVGElement).style.fontSize,
    );
  };
  expect(sizeAt(600)).toBe(nameSize);
  expect(sizeAt(240)).toBeLessThan(nameSize);
  expect(sizeAt(240)).toBeGreaterThan(5);
});

test("a name's hover text lists its links, to and from", () => {
  const chart = make();
  chart.update({
    nodes: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
    links: [
      { source: "a", target: "b" },
      { source: "a", target: "c" },
      { source: "c", target: "a" },
    ],
  });
  const hover = (cls: string) =>
    [...chart.querySelectorAll(`text.${cls}`)].map(
      (t) => t.parentElement!.querySelector("title")!.textContent,
    );
  const expected = ["a\n→ b, c\n← c", "b\n← a", "c\n→ a\n← a", "d"];
  expect(hover("matrix-row")).toEqual(expected);
  expect(hover("matrix-column")).toEqual(expected);
});
