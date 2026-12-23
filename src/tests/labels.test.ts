import { minTextSize, nameSize, textWidthAt } from "@charts/core/labelParts";
import {
  type Box,
  firstFit,
  type LabelRequest,
  overlaps,
  placeLabels,
  textBox,
} from "@charts/core/labels";

/** A name at (x, y), tried centred there and then below it. */
const name = (x: number, y: number): LabelRequest<string> => ({
  size: nameSize,
  places: (size) => [
    { box: textBox(x, y, "name", size), place: "at" },
    { box: textBox(x, y + size + 2, "name", size), place: "below" },
  ],
});

test("a text box is as wide as the estimate and as tall as the size", () => {
  const w = textWidthAt("name", 10);
  expect(textBox(50, 20, "name", 10)).toEqual([50 - w / 2, 15, 50 + w / 2, 25]);
  expect(textBox(50, 20, "name", 10, "start")[0]).toBe(50);
  expect(textBox(50, 20, "name", 10, "end")[2]).toBe(50);
});

test("boxes that only touch do not overlap", () => {
  expect(overlaps([0, 0, 10, 10], [10, 0, 20, 10])).toBe(false);
  expect(overlaps([0, 0, 10, 10], [9, 9, 20, 20])).toBe(true);
});

test("labels with room are placed at their size, at their first place", () => {
  const placed = placeLabels([name(0, 0), name(100, 0)]);
  expect(placed).toEqual([
    { size: nameSize, place: "at" },
    { size: nameSize, place: "at" },
  ]);
});

test("a label tries its other places before it shrinks", () => {
  const [, second] = placeLabels([name(0, 0), name(0, 0)]);
  expect(second).toEqual({ size: nameSize, place: "below" });
});

test("a label shrinks to fit, but not below the smallest size", () => {
  // A mark just under the first place leaves room above it only for
  // smaller text, and none below.
  const mark: Box = [-50, 4, 50, 100];
  const [label] = placeLabels([name(0, 0)], { taken: [mark] });
  expect(label).not.toBeNull();
  expect(label!.size).toBeLessThan(nameSize);
  expect(label!.size).toBeGreaterThanOrEqual(minTextSize);
  const [none] = placeLabels([name(0, 0)], { taken: [[-50, -2, 50, 100]] });
  expect(none).toBeNull();
});

test("the labels given first win the room", () => {
  // Three labels at one spot have two places: the third is hidden.
  const placed = placeLabels([name(0, 0), name(0, 0), name(0, 0)], {
    minSize: nameSize,
  });
  expect(placed.map((p) => p?.place ?? null)).toEqual(["at", "below", null]);
});

test("a label stays inside the bounds", () => {
  const [label] = placeLabels([name(0, 0)], { bounds: [-100, 2, 100, 100] });
  expect(label?.place).toBe("below");
});

test("no two shown labels overlap", () => {
  const labels = Array.from({ length: 40 }, (_, i) =>
    name((i % 5) * 12, Math.floor(i / 5) * 6),
  );
  const boxes: Box[] = [];
  placeLabels(
    labels.map((l) => ({
      ...l,
      places: (size: number) =>
        l.places(size).map((p) => ({ ...p, place: p.box })),
    })),
  ).forEach((p) => p && boxes.push(p.place));
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      expect(overlaps(boxes[i], boxes[j])).toBe(false);
  expect(boxes.length).toBeGreaterThan(0);
});

test("firstFit takes the largest size that fits, 1px at a time", () => {
  const tried: number[] = [];
  const found = firstFit(12, 9, (size) => {
    tried.push(size);
    return size <= 10 ? `at ${size}` : null;
  });
  expect(found).toEqual({ size: 10, fit: "at 10" });
  expect(tried).toEqual([12, 11, 10]);
  expect(firstFit(12, 11, () => null)).toBeNull();
});
