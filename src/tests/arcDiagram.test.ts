import arcDiagram from "@charts/graph/arcDiagram";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedGraph, emptyGraph, graph, translateOf } from "./trees";

describeChartContract(
  "arcDiagram",
  arcDiagram,
  {
    data: graph,
    changed: changedGraph,
    empty: emptyGraph,
    marks: "g.arc-node",
  },
  testOptions,
);

const make = () => arcDiagram({ width: 300, height: 300, ...testOptions });

test("puts the nodes on a line in order, an arc per link", () => {
  const chart = make();
  chart.update(graph);
  const at = Array.from(chart.querySelectorAll("g.arc-node"), translateOf);
  expect(at).toHaveLength(4);
  for (let i = 1; i < at.length; i++) {
    expect(at[i][0]).toBeGreaterThan(at[i - 1][0]);
    expect(at[i][1]).toBe(at[0][1]);
  }
  expect(chart.querySelectorAll("path.arc")).toHaveLength(3);
});

test("skips links to unknown nodes and counts each node's links", () => {
  const chart = make();
  chart.update({
    ...graph,
    links: [...graph.links, { source: "a", target: "zzz" }],
  });
  expect(chart.querySelectorAll("path.arc")).toHaveLength(3);
  expect(chart.querySelector("g.arc-node title")!.textContent).toBe(
    "a: 2 links",
  );
});

test("keeps every arc inside the chart", () => {
  const chart = arcDiagram({ width: 600, height: 120, ...testOptions });
  chart.update(graph);
  for (const path of chart.querySelectorAll("path.arc")) {
    const [, , ry] = path
      .getAttribute("d")!
      .match(/A([-\d.e]+),([-\d.e]+)/)!
      .map(Number);
    const line = translateOf(chart.querySelector("g.arc-node")!)[1];
    expect(line - ry).toBeGreaterThanOrEqual(testOptions.margin - 1e-6);
  }
});
