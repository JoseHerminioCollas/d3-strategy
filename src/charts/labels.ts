// src/charts/labels.ts
// Placing labels in crowded charts, the same way in every chart (#48):
// each label, most important first, takes the first of its places that is
// clear of what is already drawn, at its full size and then smaller, or
// is hidden. Boxes are estimated (textWidthAt), never measured.
import { minTextSize, textWidthAt } from "./labelParts";

/** A box on the chart: left, top, right, bottom. */
export type Box = [number, number, number, number];

/** Whether two boxes overlap (touching edges don't). */
export const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Whether box `a` lies inside box `b`. */
const inside = (a: Box, b: Box) =>
  a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];

/**
 * The estimated box of `text` written at `size`, its middle at `y` (as
 * with `dy="0.35em"`) and anchored at `x` as `text-anchor` would.
 */
export function textBox(
  x: number,
  y: number,
  text: string,
  size: number,
  anchor: "start" | "middle" | "end" = "middle",
): Box {
  const w = textWidthAt(text, size);
  const left = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
  return [left, y - size / 2, left + w, y + size / 2];
}

/** One label to place, and where it may go. */
export type LabelRequest<P> = {
  /** Its size when there is room: the name or value size. */
  size: number;
  /**
   * The places to try at a given size, best first: each the box the label
   * would take there, and what the chart needs to draw it there.
   */
  places: (size: number) => { box: Box; place: P }[];
};

/** Where a label went and at what size, or null when it is hidden. */
export type Placed<P> = { size: number; place: P } | null;

/**
 * Places `labels` in the order given, so the most important should come
 * first: each takes its first place, at its size and then 1px smaller each
 * time down to `minSize`, whose box is clear of `taken` (the marks and the
 * labels placed before it) and inside `bounds`. A label with no such place
 * is hidden (null); its `<title>` hover text still reads.
 */
export function placeLabels<P>(
  labels: LabelRequest<P>[],
  {
    taken = [],
    bounds,
    minSize = minTextSize,
  }: { taken?: Box[]; bounds?: Box; minSize?: number } = {},
): Placed<P>[] {
  const used = [...taken];
  return labels.map(({ size, places }) => {
    for (let s = size; s >= minSize; s--) {
      for (const { box, place } of places(s)) {
        if (bounds && !inside(box, bounds)) continue;
        if (used.some((t) => overlaps(t, box))) continue;
        used.push(box);
        return { size: s, place };
      }
    }
    return null;
  });
}
