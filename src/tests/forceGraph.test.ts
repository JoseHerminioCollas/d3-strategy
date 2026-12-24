import forceGraph from "@charts/graph/forceGraph";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { datasets } from "../presets";
import { nameSize } from "@charts/core/labelParts";
import { overlaps, textBox } from "@charts/core/labels";
import type { Graph } from "@charts/core/shapes";

const graph = {
  nodes: [{ id: "a" }, { id: "b" }, { id: "c" }],
  links: [
    { source: "a", target: "b" },
    { source: "b", target: "c" },
  ],
};

describeChartContract(
  "forceGraph",
  forceGraph,
  {
    data: graph,
    changed: { ...graph, links: [{ source: "a", target: "c" }] },
    empty: { nodes: [], links: [] },
    marks: "g.node",
  },
  testOptions,
);

const size = { width: 300, height: 300 };
const make = (duration = 0) =>
  forceGraph({ ...size, ...testOptions, duration });

const positionOf = (node: Element) => node.getAttribute("transform");

test("draws a named node per node and a line per link", () => {
  const chart = make();
  chart.update(graph);
  expect(
    Array.from(chart.querySelectorAll("g.node text"), (t) => t.textContent),
  ).toEqual(["a", "b", "c"]);
  expect(chart.querySelectorAll("line.link")).toHaveLength(2);
});

test("skips links to unknown nodes", () => {
  const chart = make();
  chart.update({
    nodes: graph.nodes,
    links: [...graph.links, { source: "a", target: "missing" }],
  });
  expect(chart.querySelectorAll("line.link")).toHaveLength(2);
});

test("keeps every node inside the margin", () => {
  const chart = make();
  chart.update(graph);
  for (const node of chart.querySelectorAll("g.node")) {
    const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/
      .exec(positionOf(node)!)!
      .slice(1)
      .map(Number);
    for (const v of [x, y]) {
      expect(v).toBeGreaterThanOrEqual(testOptions.margin);
      expect(v).toBeLessThanOrEqual(300 - testOptions.margin);
    }
  }
});

test("resize stretches the graph to the new box", () => {
  const chart = make();
  chart.update(graph);
  const xs = () =>
    Array.from(chart.querySelectorAll("g.node"), (g) =>
      Number(/translate\(([-\d.e]+)/.exec(positionOf(g)!)![1]),
    );
  const before = xs();
  chart.resize?.({ width: 600, height: 200 });
  const after = xs();
  // Wider: the graph spreads out across the new width.
  expect(Math.max(...after) - Math.min(...after)).toBeGreaterThan(
    Math.max(...before) - Math.min(...before),
  );
  // Every node is inside the new box.
  for (const x of after) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(600);
  }
});

test("the simulation stops ticking after destroy() (rule 8)", async () => {
  const chart = make(750);
  chart.update(graph);
  // The simulation runs on D3's timer; let it tick once, then destroy.
  await new Promise((resolve) => setTimeout(resolve, 50));
  chart.destroy();
  const after = Array.from(chart.querySelectorAll("g.node"), positionOf);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(Array.from(chart.querySelectorAll("g.node"), positionOf)).toEqual(
    after,
  );
});

test("the simulation moves the nodes on its own ticks while running", async () => {
  const chart = make(750);
  chart.update(graph);
  const start = Array.from(chart.querySelectorAll("g.node"), positionOf);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(Array.from(chart.querySelectorAll("g.node"), positionOf)).not.toEqual(
    start,
  );
  chart.destroy();
});

describe("names in a crowded graph", () => {
  // The D3 modules at the smallest chart size, where names collide.
  const crowded = () => {
    const chart = forceGraph({ width: 240, height: 240, ...testOptions });
    chart.update(datasets.d3.data as Graph);
    return chart;
  };
  const shownBoxes = (chart: Element) =>
    Array.from(chart.querySelectorAll("g.node"), (g) => {
      const t = g.querySelector("text")!;
      if (t.getAttribute("display") === "none") return null;
      const [x, y] = (g.getAttribute("transform") ?? "")
        .match(/[-\d.]+/g)!
        .map(Number);
      return textBox(
        x + Number(t.getAttribute("x")),
        y + Number(t.getAttribute("y")),
        t.textContent ?? "",
        parseFloat(t.style.fontSize) || nameSize,
        (t.getAttribute("text-anchor") ?? "start") as "start",
      );
    });

  test("no two shown names overlap, and all stay in the chart", () => {
    const chart = crowded();
    const boxes = shownBoxes(chart).filter((b) => b !== null);
    expect(boxes.length).toBeGreaterThan(0);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++)
        expect(overlaps(boxes[i], boxes[j])).toBe(false);
      expect(boxes[i][0]).toBeGreaterThanOrEqual(0);
      expect(boxes[i][2]).toBeLessThanOrEqual(240);
    }
    chart.destroy();
  });

  test("every node has hover text with its name, shown or not", () => {
    const chart = crowded();
    const titles = Array.from(
      chart.querySelectorAll("g.node > title"),
      (t) => t.textContent,
    );
    expect(titles).toEqual((datasets.d3.data as Graph).nodes.map((n) => n.id));
    chart.destroy();
  });
});

test.each([
  [360, 360],
  [630, 420],
])(
  "spreads a graph with many links over the box, at %d × %d",
  (width, height) => {
    const chart = forceGraph({ width, height, ...testOptions, margin: 20 });
    chart.update(datasets.chainProjects.data);
    const places = Array.from(chart.querySelectorAll("g.node"), (g) =>
      positionOf(g)!
        .match(/[-\d.]+/g)!
        .map(Number),
    );
    const span = (axis: number) => {
      const at = places.map((p) => p[axis]);
      return Math.max(...at) - Math.min(...at);
    };
    expect(span(0) / (width - 40)).toBeGreaterThan(0.7);
    expect(span(1) / (height - 40)).toBeGreaterThan(0.7);
    chart.destroy();
  },
);
