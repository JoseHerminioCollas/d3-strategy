import contourDensity from "@charts/points/contourDensity";
import type { Point } from "@charts/core/shapes";
import { pointKeyRoom, pointTargets } from "@charts/points/pointsParts";
import { describeChartContract } from "./chartContract";
import { contourOptions } from "./options";
import { movedPoints, points } from "./points";

describeChartContract(
  "contourDensity",
  contourDensity,
  { data: points, changed: movedPoints, empty: [], marks: "circle.point" },
  contourOptions,
);

const make = () =>
  contourDensity({ width: 300, height: 300, ...contourOptions });

/** Two clumps of points. */
const clumps: Point[] = [
  ...Array.from({ length: 20 }, (_, i) => ({
    x: 10 + (i % 4),
    y: 10 + (i % 5),
  })),
  ...Array.from({ length: 20 }, (_, i) => ({
    x: 80 + (i % 4),
    y: 70 + (i % 5),
  })),
];

test("draws contours shaded in levels from 1 to 5, light to dark", () => {
  const chart = make();
  chart.update(clumps);
  const levels = Array.from(chart.querySelectorAll("path.contour"), (p) =>
    Number(p.getAttribute("data-level")),
  );
  expect(levels.length).toBeGreaterThan(2);
  expect(levels[0]).toBe(1);
  expect(levels.at(-1)).toBe(5);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(chart.querySelectorAll("circle.point")).toHaveLength(40);
});

test("clips the contours to the plot", () => {
  const chart = make();
  chart.update(clumps);
  const group = chart.querySelector("g.contours")!;
  const id = /url\(#(.+)\)/.exec(group.getAttribute("clip-path")!)![1];
  const rect = chart.querySelector(`clipPath#${id} rect`)!;
  expect(Number(rect.getAttribute("x"))).toBe(contourOptions.margin);
  expect(Number(rect.getAttribute("width"))).toBe(
    300 - 2 * contourOptions.margin,
  );
});

test("draws no contours for no points", () => {
  const chart = make();
  chart.update(clumps);
  chart.update([]);
  expect(chart.querySelectorAll("path.contour")).toHaveLength(0);
});

test("titles the axes, and keeps the contours above the x title", () => {
  const chart = contourDensity({
    width: 300,
    height: 300,
    ...contourOptions,
    xLabel: "Across",
    yLabel: "Up",
  });
  chart.update(clumps);
  expect(
    Array.from(chart.querySelectorAll("text.axis-title"), (t) => t.textContent),
  ).toEqual(["Across", "Up"]);
  const rect = chart.querySelector("clipPath rect")!;
  // Less the x title's room under the plot and the key's line above it.
  expect(Number(rect.getAttribute("height"))).toBeCloseTo(
    300 - 2 * contourOptions.margin - 12 - pointKeyRoom,
  );
});

test("a key above the plot gives the five levels, between the level words", () => {
  const chart = contourDensity({ width: 300, height: 300, ...contourOptions });
  chart.update(clumps);
  const key = chart.querySelector("g.level-key")!;
  expect(key.querySelectorAll("rect")).toHaveLength(5);
  expect(
    Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  ).toEqual(["Sparser", "Denser"]);
  const [, keyY] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(key.parentElement!.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  const plotTop = Number(
    chart.querySelector("clipPath rect")!.getAttribute("y"),
  );
  expect(keyY).toBeGreaterThan(0);
  expect(keyY).toBeLessThan(plotTop);
  // No title: the words say what the levels are.
  expect(chart.querySelector("text.key-title")).toBeNull();
  chart.update([]);
  expect(key.parentElement!.getAttribute("display")).toBe("none");
});

test.each([240, 360])("cuts no contour at the plot's edges, at %d", (side) => {
  const chart = contourDensity({
    width: side,
    height: side,
    ...contourOptions,
    xLabel: "Across",
  });
  chart.update(clumps);
  const clip = chart.querySelector("clipPath rect")!;
  const [left, top, width, height] = ["x", "y", "width", "height"].map((a) =>
    Number(clip.getAttribute(a)),
  );
  const corners = Array.from(chart.querySelectorAll("path.contour")).flatMap(
    (p) =>
      Array.from(
        p.getAttribute("d")!.matchAll(/([-\d.e]+),([-\d.e]+)/g),
        (m) => [Number(m[1]), Number(m[2])],
      ),
  );
  expect(corners.length).toBeGreaterThan(0);
  for (const [x, y] of corners) {
    expect(x).toBeGreaterThanOrEqual(left - 0.1);
    expect(x).toBeLessThanOrEqual(left + width + 0.1);
    expect(y).toBeGreaterThanOrEqual(top - 0.1);
    expect(y).toBeLessThanOrEqual(top + height + 0.1);
  }
});

describe("the area where the pointer finds a dot", () => {
  const cornersOf = (path: string) =>
    path
      .slice(1, -1)
      .split("L")
      .map((c) => c.split(",").map(Number));

  test("is a circle round a dot on its own", () => {
    const [target] = pointTargets([[50, 50]], 14);
    for (const [x, y] of cornersOf(target))
      expect(Math.hypot(x, y)).toBeCloseTo(14);
  });

  test("stops halfway to each neighbor, so the nearest dot answers", () => {
    const places: [number, number][] = [
      [50, 50],
      [56, 50],
      [52, 58],
      [90, 90],
      [50, 50],
    ];
    pointTargets(places, 14).forEach((target, i) => {
      const corners = cornersOf(target);
      expect(corners.length).toBeGreaterThan(2);
      for (const [dx, dy] of corners) {
        const x = places[i][0] + dx;
        const y = places[i][1] + dy;
        const own = Math.hypot(dx, dy);
        for (const [ox, oy] of places)
          expect(own).toBeLessThanOrEqual(Math.hypot(x - ox, y - oy) + 1e-6);
      }
    });
  });

  test("carries the dot's hover text, and holds for dots at one place", () => {
    const chart = make();
    chart.update([
      { x: 1, y: 1, label: "A" },
      { x: 1, y: 1, label: "B" },
      { x: 5, y: 5, label: "C" },
    ]);
    const spots = Array.from(chart.querySelectorAll("g.point-spot"));
    expect(spots).toHaveLength(3);
    for (const s of spots) {
      expect(s.querySelector(":scope > title")!.textContent).toMatch(/^[ABC]:/);
      expect(s.querySelector("path.point-target")!.getAttribute("d")).toMatch(
        /^M.+Z$/,
      );
    }
  });
});
