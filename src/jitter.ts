import type { LabelledValue, ShapedData } from "@charts/shapes";

/**
 * Moves every value by a random whole step between -maxStep and maxStep.
 * `random` can be replaced in tests to get exact results.
 */
export const jitter = (
  data: number[],
  maxStep: number,
  random: () => number = Math.random,
) => data.map((d) => d + Math.round((random() * 2 - 1) * maxStep));

/** Moves every value like `jitter`, keeping each label. */
export const jitterLabelled = (
  data: LabelledValue[],
  maxStep: number,
  random: () => number = Math.random,
): LabelledValue[] =>
  data.map((d) => ({ ...d, value: jitter([d.value], maxStep, random)[0] }));

/**
 * The demo animation for data of any shape: moves the values and keeps
 * everything else, so the result has the same shape.
 */
export const jitterShaped = (
  shaped: ShapedData,
  maxStep: number,
  random: () => number = Math.random,
): ShapedData => {
  switch (shaped.shape) {
    case "numbers":
      return { shape: "numbers", data: jitter(shaped.data, maxStep, random) };
    case "labelled":
      return {
        shape: "labelled",
        data: jitterLabelled(shaped.data, maxStep, random),
      };
  }
};
