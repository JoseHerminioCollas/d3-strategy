// src/charts/core/labels.ts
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

/**
 * The first size, from `size` down 1px at a time to `minSize`, at which
 * `tryAt` finds room (anything but null), with what it found; or null.
 * The step every crowded label takes before it is hidden.
 */
export function firstFit<T>(
  size: number,
  minSize: number,
  tryAt: (size: number) => T | null,
): { size: number; fit: T } | null {
  for (let s = size; s >= minSize; s--) {
    const fit = tryAt(s);
    if (fit !== null) return { size: s, fit };
  }
  return null;
}

/**
 * `text` over as few lines as fit `width` at `size`, words kept whole and
 * in order; null if a word alone is wider.
 */
export function wrapWords(
  text: string,
  width: number,
  size: number,
): string[] | null {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && textWidthAt(`${last} ${word}`, size) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else if (textWidthAt(word, size) <= width) {
      lines.push(word);
    } else {
      return null;
    }
  }
  return lines;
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
    const found = firstFit(
      size,
      minSize,
      (s) =>
        places(s).find(
          ({ box }) =>
            (!bounds || inside(box, bounds)) &&
            !used.some((t) => overlaps(t, box)),
        ) ?? null,
    );
    if (!found) return null;
    used.push(found.fit.box);
    return { size: found.size, place: found.fit.place };
  });
}
