import type {
  Candles,
  DatedValue,
  Flows,
  Geo,
  LabelledValue,
  Matrix,
  Point,
  Records,
  Series,
  Shape,
  ShapedData,
} from "@charts/core/shapes";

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

/** Moves one value like `jitter`; one that starts at zero or above stays there. */
const jitterCount = (value: number, maxStep: number, random: () => number) => {
  const moved = jitterOne(value, maxStep, random);
  return value >= 0 ? Math.max(0, moved) : moved;
};

/**
 * Moves every value like `jitter`, keeping each label. A value that starts
 * at zero or above stays there: a slice of a pie can't be less than nothing.
 */
export const jitterLabelled = (
  data: LabelledValue[],
  maxStep: number,
  random: () => number = Math.random,
): LabelledValue[] =>
  data.map((d) => ({ ...d, value: jitterCount(d.value, maxStep, random) }));

/**
 * Moves every value like `jitter`, keeping each date. A value that starts at
 * zero or above stays there.
 */
export const jitterDated = (
  data: DatedValue[],
  maxStep: number,
  random: () => number = Math.random,
): DatedValue[] =>
  data.map((d) => ({ ...d, value: jitterCount(d.value, maxStep, random) }));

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
 * Moves each point's x and y like `jitter`, keeping its size and label. A
 * coordinate that starts at zero or above stays there, as incomes and
 * ages must.
 */
export const jitterPoints = (
  data: Point[],
  maxStep: number,
  random: () => number = Math.random,
): Point[] => {
  const move = (v: number) => jitterCount(v, maxStep, random);
  return data.map((p) => ({ ...p, x: move(p.x), y: move(p.y) }));
};

/**
 * Moves every value in the table like `jitter`, keeping the names. A
 * value that starts at zero or above stays there: tables are often
 * counts.
 */
export const jitterMatrix = (
  data: Matrix,
  maxStep: number,
  random: () => number = Math.random,
): Matrix => ({
  names: data.names,
  values: data.values.map((row) =>
    jitter(row, maxStep, random).map((v, j) =>
      row[j] >= 0 ? Math.max(0, v) : v,
    ),
  ),
});

/**
 * Moves every value, keeping the fields and the rows' labels. Fields can
 * differ by powers of ten (income and population), so each field's step
 * is `maxStep` percent of its largest value, rounded like `jitter`. A
 * value that starts at zero or above stays there.
 */
export const jitterRecords = (
  data: Records,
  maxStep: number,
  random: () => number = Math.random,
): Records => {
  const steps = data.fields.map(
    (_, f) =>
      (Math.max(0, ...data.rows.map((r) => Math.abs(r.values[f] ?? 0))) *
        maxStep) /
      100,
  );
  return {
    fields: data.fields,
    rows: data.rows.map((r) => ({
      ...r,
      values: r.values.map((v, f) => jitterCount(v, steps[f], random)),
    })),
  };
};

/**
 * Moves every country's value like `jitter`, keeping the ids, names and
 * unit. A value that starts at zero or above stays there.
 */
export const jitterGeo = (
  data: Geo,
  maxStep: number,
  random: () => number = Math.random,
): Geo => ({
  ...data,
  regions: data.regions.map((r) => ({
    ...r,
    value: jitterCount(r.value, maxStep, random),
  })),
});

/**
 * Moves every link's amount like `jitter`, keeping the nodes and unit. An
 * amount stays above zero: a flow needs one, so it stops at the smallest
 * step.
 */
export const jitterFlows = (
  data: Flows,
  maxStep: number,
  random: () => number = Math.random,
): Flows => {
  const least = maxStep > 0 ? 10 ** Math.floor(Math.log10(maxStep)) : 0;
  return {
    ...data,
    links: data.links.map((l) => ({
      ...l,
      value: Math.max(least, jitterOne(l.value, maxStep, random)),
    })),
  };
};

/**
 * Moves every closing price like `jitter`, and the rest with it, so each
 * candle is still one: a period opens as far from the close before it as it
 * did, and the wicks reach as far past the body. No price goes below zero.
 * Volumes move by as large a part of the largest as prices do.
 */
export const jitterCandles = (
  data: Candles,
  maxStep: number,
  random: () => number = Math.random,
): Candles => {
  const { candles } = data;
  const most = (of: (c: Candles["candles"][number]) => number) =>
    Math.max(0, ...candles.map(of));
  const volumeStep =
    (maxStep * most((c) => c.volume)) / (most((c) => c.high) || 1);
  // As many decimals as the closing prices move in, and one more.
  const tidy = (v: number) => Number(Math.max(0, v).toFixed(2));
  const closes = candles.map((c) => jitterCount(c.close, maxStep, random));
  return {
    ...data,
    candles: candles.map((c, i) => {
      const close = closes[i];
      const open = i
        ? tidy(closes[i - 1] + c.open - candles[i - 1].close)
        : c.open;
      return {
        ...c,
        open,
        close,
        high: tidy(Math.max(open, close) + c.high - Math.max(c.open, c.close)),
        low: tidy(Math.min(open, close) + c.low - Math.min(c.open, c.close)),
        volume: jitterCount(c.volume, volumeStep, random),
      };
    }),
  };
};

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
    case "points":
      return {
        shape: "points",
        data: jitterPoints(shaped.data, maxStep, random),
      };
    case "matrix":
      return {
        shape: "matrix",
        data: jitterMatrix(shaped.data, maxStep, random),
      };
    case "candles":
      return {
        shape: "candles",
        data: jitterCandles(shaped.data, maxStep, random),
      };
    case "records":
      return {
        shape: "records",
        data: jitterRecords(shaped.data, maxStep, random),
      };
    case "geo":
      return { shape: "geo", data: jitterGeo(shaped.data, maxStep, random) };
    case "flows":
      return {
        shape: "flows",
        data: jitterFlows(shaped.data, maxStep, random),
      };
    case "graph":
    case "hierarchy":
      return shaped;
  }
};
