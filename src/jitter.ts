/**
 * Moves every value by a random whole step between -maxStep and maxStep.
 * `random` can be replaced in tests to get exact results.
 */
export const jitter = (
  data: number[],
  maxStep: number,
  random: () => number = Math.random,
) => data.map((d) => d + Math.round((random() * 2 - 1) * maxStep));
