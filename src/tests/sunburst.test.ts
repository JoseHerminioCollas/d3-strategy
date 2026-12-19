import sunburst from "@charts/hierarchy/sunburst";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree } from "./trees";

describeChartContract(
  "sunburst",
  sunburst,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "path.segment" },
  testOptions,
);

const make = () => sunburst({ width: 300, height: 300, ...testOptions });

test("draws a segment per node, colored by top-level group", () => {
  const chart = make();
  chart.update(tree);
  const segments = Array.from(chart.querySelectorAll("path.segment"));
  expect(segments).toHaveLength(9);
  const color = Object.fromEntries(
    segments.map((p) => [
      p.querySelector("title")!.textContent,
      p.getAttribute("data-color"),
    ]),
  );
  expect(color["Root (5)"]).toBeNull();
  expect(color.a1).toBe(color["Alpha (2)"]);
  expect(color["Beta (2)"]).not.toBe(color["Alpha (2)"]);
  for (const p of segments) expect(p.getAttribute("d")).not.toMatch(/NaN/);
});

test("writes a name only where it fits", () => {
  const big = make();
  big.update(tree);
  const shown = (chart: Element) =>
    Array.from(chart.querySelectorAll("text.segment-label")).filter(
      (t) => t.getAttribute("display") !== "none",
    ).length;
  const small = sunburst({ width: 60, height: 60, ...testOptions });
  small.update(tree);
  expect(shown(big)).toBeGreaterThan(shown(small));
});

const lopsided = {
  name: "Life",
  children: [
    { name: "Bacteria" },
    {
      name: "Eukaryotes",
      children: [
        { name: "Plants", children: [{ name: "Mosses" }, { name: "Ferns" }] },
        {
          name: "Animals",
          children: [{ name: "Fish" }, { name: "Birds" }, { name: "Bats" }],
        },
      ],
    },
  ],
};

const segments = (chart: Element) =>
  Object.fromEntries(
    Array.from(chart.querySelectorAll("path.segment"), (p) => [
      p.querySelector("title")!.textContent!.replace(/ \(\d+\)$/, ""),
      p,
    ]),
  );

test("colors by the level below a child that holds nearly every leaf", () => {
  const chart = sunburst({ width: 300, height: 300, ...testOptions });
  chart.update(lopsided);
  const color = (name: string) =>
    segments(chart)[name].getAttribute("data-color");
  // Eukaryotes holds 5 of 6 leaves, so its children are the groups.
  expect(color("Eukaryotes")).toBeNull();
  expect(
    new Set([color("Bacteria"), color("Plants"), color("Animals")]).size,
  ).toBe(3);
  expect(color("Mosses")).toBe(color("Plants"));
  expect(color("Bats")).toBe(color("Animals"));
});

test("runs a shallow leaf's segment out to the edge", () => {
  const chart = sunburst({ width: 300, height: 300, ...testOptions });
  chart.update(lopsided);
  const outer = (name: string) => {
    // The arc's outer radius is the largest distance in its path.
    const d = segments(chart)[name].getAttribute("d")!;
    const numbers = d.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number);
    let most = 0;
    for (let i = 0; i + 1 < numbers.length; i++) {
      most = Math.max(most, Math.hypot(numbers[i], numbers[i + 1]));
    }
    return most;
  };
  expect(outer("Bacteria")).toBeCloseTo(outer("Bats"), 0);
});
