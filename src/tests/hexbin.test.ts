import hexbin from "@charts/points/hexbin";
import type { Point } from "@charts/shapes";
import { describeChartContract } from "./chartContract";
import { hexbinOptions } from "./options";
import { movedPoints, points } from "./points";

describeChartContract(
  "hexbin",
  hexbin,
  { data: points, changed: movedPoints, empty: [], marks: "path.hex" },
  hexbinOptions,
);

const make = (radius = 12) =>
  hexbin({ width: 300, height: 300, ...hexbinOptions, radius });

/** A clump of 20 points at one place, and one point far from it. */
const clumpAndOne: Point[] = [
  ...Array.from({ length: 20 }, () => ({ x: 10, y: 10 })),
  { x: 90, y: 90 },
];

const hexes = (chart: Element) =>
  Array.from(chart.querySelectorAll("path.hex"));

test("draws a hexagon where points are, shaded by how many it holds", () => {
  const chart = make();
  chart.update(clumpAndOne);
  expect(hexes(chart)).toHaveLength(2);
  const byTitle = (t: string) =>
    hexes(chart).find((h) => h.querySelector("title")!.textContent === t)!;
  expect(byTitle("20 points").getAttribute("data-level")).toBe("5");
  expect(byTitle("1 point").getAttribute("data-level")).toBe("1");
});

test("shades the fullest darkest, even when each holds one point", () => {
  const chart = make();
  chart.update([
    { x: 0, y: 0 },
    { x: 100, y: 100 },
  ]);
  expect(hexes(chart).map((h) => h.getAttribute("data-level"))).toEqual([
    "5",
    "5",
  ]);
});

test("draws hexagons of the radius asked for", () => {
  const chart = make(20);
  chart.update(clumpAndOne);
  const d = hexes(chart)[0].getAttribute("d")!;
  // The first corner is straight above the center, one radius away.
  expect(d).toMatch(/^m0,-20/i);
});

test("keeps the hexagons inside the plot", () => {
  const chart = make();
  chart.update(clumpAndOne);
  const clip = chart.querySelector("clipPath rect")!;
  const left = Number(clip.getAttribute("x"));
  const right = left + Number(clip.getAttribute("width"));
  for (const h of hexes(chart)) {
    const x = Number(
      /translate\(([-\d.e]+),/.exec(h.getAttribute("transform")!)![1],
    );
    expect(x).toBeGreaterThanOrEqual(left - 12);
    expect(x).toBeLessThanOrEqual(right + 12);
  }
  expect(chart.querySelector("g.hexes")!.getAttribute("clip-path")).toMatch(
    /^url\(#hexbin-clip-\d+\)$/,
  );
});

test("counts again when the points move", () => {
  const chart = make();
  chart.update(clumpAndOne);
  chart.update(clumpAndOne.map((p, i) => (i < 10 ? { x: 90, y: 90 } : p)));
  const counts = hexes(chart)
    .map((h) => h.querySelector("title")!.textContent)
    .sort();
  expect(counts).toEqual(["10 points", "11 points"]);
});
