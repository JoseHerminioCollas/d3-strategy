import { jitter } from "../jitter";

const data = [0, 10, -5];

test("moves nothing when the random value is in the middle", () => {
  expect(jitter(data, 5, () => 0.5)).toEqual(data);
});

test("moves by exactly maxStep at the ends of the random range", () => {
  expect(jitter(data, 5, () => 0)).toEqual([-5, 5, -10]);
  expect(jitter(data, 5, () => 1)).toEqual([5, 15, 0]);
});

test("keeps every step whole and within maxStep", () => {
  const values = Array.from({ length: 200 }, (_, i) => i);
  const moved = jitter(values, 3);
  moved.forEach((v, i) => {
    const step = v - values[i];
    expect(Number.isInteger(step)).toBe(true);
    expect(Math.abs(step)).toBeLessThanOrEqual(3);
  });
});

test("returns a new array and leaves the input unchanged", () => {
  const input = [1, 2, 3];
  const output = jitter(input, 5, () => 1);
  expect(output).not.toBe(input);
  expect(input).toEqual([1, 2, 3]);
});
