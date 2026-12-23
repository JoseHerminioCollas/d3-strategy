// src/tests/points.ts
// Points and tables the points and matrix chart tests share.
import type { Matrix, Point } from "@charts/core/shapes";

export const points: Point[] = [
  { x: 1, y: 10, size: 100, label: "Big" },
  { x: 5, y: 20, size: 25, label: "Mid" },
  { x: 9, y: 15, size: 4, label: "Small" },
  { x: 3, y: 30, size: 9, label: "Other" },
];

/** The same points, each moved a little. */
export const movedPoints: Point[] = points.map((p) => ({
  ...p,
  x: p.x + 1,
  y: p.y - 1,
}));

export const table: Matrix = {
  names: ["Ann", "Bob", "Cy"],
  values: [
    [5, 3, 1],
    [2, 8, 4],
    [6, 0, 9],
  ],
};

/** The same table with every value one higher. */
export const changedTable: Matrix = {
  ...table,
  values: table.values.map((row) => row.map((v) => v + 1)),
};

/** Where a mark's transform moves it, or its cx and cy. */
export const placeOf = (el: Element): [number, number] => {
  const t = el.getAttribute("transform");
  if (t) {
    const [x, y] = /translate\(([-\d.e]+),\s*([-\d.e]+)\)/.exec(t)!.slice(1);
    return [Number(x), Number(y)];
  }
  return [Number(el.getAttribute("cx")), Number(el.getAttribute("cy"))];
};
