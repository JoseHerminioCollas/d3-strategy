// Which data sets each chart can draw: a data set fits a chart when both
// have the same shape (src/charts/core/shapes.ts), unless the data set rules
// the chart out. Also whether a chart offers the demo animation.
import { charts, type ChartType } from "@charts/core/registry";
import type { Shape } from "@charts/core/shapes";
import { animates } from "./jitter";
import { datasets, type DatasetKey } from "./presets";

const datasetKeys = Object.keys(datasets) as DatasetKey[];

export const fits = (chartType: ChartType, datasetKey: DatasetKey) => {
  const dataset: { shape: Shape; notFor?: ChartType[] } = datasets[datasetKey];
  return (
    charts[chartType].shape === dataset.shape &&
    !dataset.notFor?.includes(chartType)
  );
};

/** The data sets a chart can draw, in preset order. */
export const datasetsFor = (chartType: ChartType): DatasetKey[] =>
  datasetKeys.filter((key) => fits(chartType, key));

/**
 * Whether the chart offers the demo animation with this data set: its
 * shape's data can move (`animates`), and neither is marked `still`.
 */
export const chartAnimates = (chartType: ChartType, datasetKey: DatasetKey) => {
  const chart: { shape: Shape; still?: boolean } = charts[chartType];
  const dataset: { shape: Shape; still?: boolean } = datasets[datasetKey];
  return animates(chart.shape) && !chart.still && !dataset.still;
};
