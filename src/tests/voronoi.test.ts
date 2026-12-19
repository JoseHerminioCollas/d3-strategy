import voronoi from "@charts/points/voronoi";
import { describeChartContract } from "./chartContract";
import { voronoiOptions } from "./options";
import { movedPoints, points } from "./points";

describeChartContract(
  "voronoi",
  voronoi,
  { data: points, changed: movedPoints, empty: [], marks: "path.voronoi-cell" },
  voronoiOptions,
);

const make = () => voronoi({ width: 300, height: 300, ...voronoiOptions });

/** The corners of a path made of straight lines. */
const cornersOf = (d: string) => {
  const n = d.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => [
    n[2 * i],
    n[2 * i + 1],
  ]);
};

test("draws a cell per point, each holding its point, inside the plot", () => {
  const chart = make();
  chart.update(points);
  const cells = Array.from(chart.querySelectorAll("path.voronoi-cell"));
  const dots = Array.from(chart.querySelectorAll("circle.point"));
  expect(cells).toHaveLength(4);
  expect(dots).toHaveLength(4);
  const { margin } = voronoiOptions;
  cells.forEach((cell, i) => {
    const corners = cornersOf(cell.getAttribute("d")!);
    for (const [x, y] of corners) {
      expect(x).toBeGreaterThanOrEqual(margin - 1e-6);
      expect(x).toBeLessThanOrEqual(300 - margin + 1e-6);
      expect(y).toBeGreaterThanOrEqual(margin - 1e-6);
      expect(y).toBeLessThanOrEqual(300 - margin + 1e-6);
    }
    // The point lies within its cell's corners.
    const cx = Number(dots[i].getAttribute("cx"));
    const xs = corners.map((c) => c[0]);
    expect(cx).toBeGreaterThanOrEqual(Math.min(...xs));
    expect(cx).toBeLessThanOrEqual(Math.max(...xs));
  });
  expect(cells[1].querySelector("title")!.textContent).toBe("Mid: 5, 20 (25)");
});

test("draws the Delaunay triangles joining the points", () => {
  const chart = make();
  chart.update(points);
  expect(chart.querySelector("path.delaunay")!.getAttribute("d")).toMatch(/^M/);
  chart.update([points[0]]);
  expect(chart.querySelector("path.delaunay")!.getAttribute("d")).toBeNull();
});
