import hexbin from "@charts/points/hexbin";
import type { Point } from "@charts/core/shapes";
import { describeChartContract } from "./chartContract";
import { hexbinOptions } from "./options";
import { movedPoints, placeOf, points } from "./points";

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

const keyOf = (chart: Element) => {
  const key = chart.querySelector("g.level-key")!;
  return {
    key,
    levels: Array.from(key.querySelectorAll("rect"), (r) =>
      r.getAttribute("data-level"),
    ),
    texts: Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  };
};

test("a key above the plot gives five levels, from 1 to the fullest", () => {
  const chart = make();
  chart.update(clumpAndOne);
  const { key, levels, texts } = keyOf(chart);
  expect(levels).toEqual(["1", "2", "3", "4", "5"]);
  expect(texts).toEqual(["1", "20"]);
  expect(chart.querySelector("text.key-title")!.textContent).toBe(
    "Points per hexagon",
  );
  chart.update([]);
  expect(key.parentElement!.getAttribute("display")).toBe("none");
});

test("with few points in the fullest, the key gives only the levels used, by count", () => {
  const chart = make();
  // Two hexagons of one point and one of two: counts 1 and 2 take levels
  // 3 and 5, out of five from zero.
  chart.update([
    { x: 10, y: 10 },
    { x: 10, y: 10 },
    { x: 50, y: 50 },
    { x: 90, y: 90 },
  ]);
  expect(keyOf(chart)).toMatchObject({ levels: ["3", "5"], texts: ["1", "2"] });
  // Counts 4 and 5 share the darkest level.
  chart.update([
    ...Array.from({ length: 5 }, () => ({ x: 10, y: 10 })),
    { x: 90, y: 90 },
  ]);
  expect(keyOf(chart)).toMatchObject({
    levels: ["2", "3", "4", "5"],
    texts: ["1", "2", "3", "4–5"],
  });
  // Each square matches the hexagons it names.
  const hexLevel = (n: string) =>
    hexes(chart)
      .find((h) => h.querySelector("title")!.textContent!.startsWith(n))!
      .getAttribute("data-level");
  expect(hexLevel("1 point")).toBe("2");
  expect(hexLevel("5 points")).toBe("5");
});

test("names what it counts, and the points in a hexagon, when they have names", () => {
  const chart = hexbin({
    width: 300,
    height: 300,
    ...hexbinOptions,
    pointNames: ["country", "countries"],
  });
  chart.update([
    { x: 10, y: 10, label: "Japan" },
    { x: 10, y: 10, label: "Norway" },
    { x: 90, y: 90, label: "Chad" },
  ]);
  expect(chart.querySelector("text.key-title")!.textContent).toBe(
    "Countries per hexagon",
  );
  expect(
    hexes(chart)
      .map((h) => h.querySelector("title")!.textContent)
      .sort(),
  ).toEqual(["1 country: Chad", "2 countries: Japan, Norway"]);
});

test("lists at most eight names in a hexagon", () => {
  const chart = make();
  chart.update(
    Array.from({ length: 11 }, (_, i) => ({ x: 10, y: 10, label: `P${i}` })),
  );
  expect(hexes(chart)[0].querySelector("title")!.textContent).toBe(
    "11 points: P0, P1, P2, P3, P4, P5, P6, P7 and 3 more",
  );
});

test.each([240, 360])("cuts no hexagon at the plot's edges, at %d", (side) => {
  const chart = hexbin({
    width: side,
    height: side,
    ...hexbinOptions,
    xLabel: "Across",
  });
  // Points at every corner and along the edges.
  chart.update(
    [0, 25, 50, 75, 100].flatMap((x) => [0, 40, 100].map((y) => ({ x, y }))),
  );
  const clip = chart.querySelector("clipPath rect")!;
  const [left, top, width, height] = ["x", "y", "width", "height"].map((a) =>
    Number(clip.getAttribute(a)),
  );
  const half = 12 * Math.sin(Math.PI / 3);
  for (const h of hexes(chart)) {
    const [x, y] = placeOf(h);
    expect(x - half).toBeGreaterThanOrEqual(left - 0.1);
    expect(x + half).toBeLessThanOrEqual(left + width + 0.1);
    expect(y - 12).toBeGreaterThanOrEqual(top - 0.1);
    expect(y + 12).toBeLessThanOrEqual(top + height + 0.1);
  }
});
