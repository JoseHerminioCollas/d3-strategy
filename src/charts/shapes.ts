// src/charts/shapes.ts
// The data shapes the demo's charts draw, by name. The registry
// (registry.ts) says which shape each chart accepts, and the presets
// (src/presets.ts) tag each data set with its shape, so a chart is only
// given data it can draw.

/** A value with a name, such as sales of one product. */
export type LabelledValue = { label: string; value: number };

export type Shapes = {
  /** A list of numbers, such as measurements. */
  numbers: number[];
  /** Named values, such as sales per product. */
  labelled: LabelledValue[];
};

export type Shape = keyof Shapes;

/** Data tagged with its shape. Checking `shape` narrows `data`. */
export type ShapedData = {
  [S in Shape]: { shape: S; data: Shapes[S] };
}[Shape];
