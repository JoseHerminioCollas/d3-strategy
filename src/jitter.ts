import type {
  DatedValue,
  LabelledValue,
  Series,
  Shape,
  ShapedData,
} from "@charts/shapes";

/**
 * Moves every value by a random step between -maxStep and maxStep, in whole
 * units of maxStep's size: whole numbers for a maxStep of 5, tenths for 0.3.
 * `random` can be replaced in tests to get exact results.
 */
export const jitter = (
  data: number[],
  maxStep: number,
  random: () => number = Math.random,
) => {
  if (!(maxStep > 0)) return [...data];
  const digits = Math.max(0, -Math.floor(Math.log10(maxStep)));
  const unit = 10 ** -digits;
  return data.map((d) => {
    const step = Math.round(((random() * 2 - 1) * maxStep) / unit) * unit;
    return Number((d + step).toFixed(digits));
  });
};

/** Moves one value like `jitter`. */
const jitterOne = (value: number, maxStep: number, random: () => number) =>
  jitter([value], maxStep, random)[0];

/** Moves every value like `jitter`, keeping each label. */
export const jitterLabelled = (
  data: LabelledValue[],
  maxStep: number,
  random: () => number = Math.random,
): LabelledValue[] =>
  data.map((d) => ({ ...d, value: jitterOne(d.value, maxStep, random) }));

/** Moves every value like `jitter`, keeping each date. */
export const jitterDated = (
  data: DatedValue[],
  maxStep: number,
  random: () => number = Math.random,
): DatedValue[] =>
  data.map((d) => ({ ...d, value: jitterOne(d.value, maxStep, random) }));

/**
 * Moves every value like `jitter`, keeping the x and the series' names.
 * A value that starts at zero or above stays there: series are often
 * counts, stacked on each other, which can't go below zero.
 */
export const jitterSeries = (
  data: Series,
  maxStep: number,
  random: () => number = Math.random,
): Series => ({
  x: data.x,
  series: data.series.map((s) => ({
    ...s,
    values: jitter(s.values, maxStep, random).map((v, i) =>
      s.values[i] >= 0 ? Math.max(0, v) : v,
    ),
  })),
});

/**
 * Whether the demo animation can change data of this shape. A graph and a
 * hierarchy have no values to move, so their charts are not animated.
 */
export const animates = (shape: Shape) =>
  shape !== "graph" && shape !== "hierarchy";

/**
 * The demo animation for data of any shape: moves the values and keeps
 * everything else, so the result has the same shape. Data that does not
 * animate (`animates`) is returned unchanged.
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
    case "dated":
      return {
        shape: "dated",
        data: jitterDated(shaped.data, maxStep, random),
      };
    case "series":
      return {
        shape: "series",
        data: jitterSeries(shaped.data, maxStep, random),
      };
    case "graph":
    case "hierarchy":
      return shaped;
  }
};
