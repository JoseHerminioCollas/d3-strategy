// Which data sets each chart can draw: a data set fits a chart when both
// have the same shape (src/charts/core/shapes.ts), unless the data set rules
// the chart out. Also whether a chart offers the demo animation.
import { charts, type ChartType } from "@charts/core/registry";
import type { Shape } from "@charts/core/shapes";
import { animates } from "./jitter";
import type { SourceKey } from "./data/sources";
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
 * Whether the chart offers the demo animation with this data set. It changes
 * the values at random, so only made-up data has it, and approximate data
 * that says it `mayChange`: real figures are never changed. The shape's data
 * must be able to move too (`animates`), and the chart not be marked `still`.
 */
export const chartAnimates = (chartType: ChartType, datasetKey: DatasetKey) => {
  const chart: { shape: Shape; still?: boolean } = charts[chartType];
  const dataset: { source: SourceKey; mayChange?: boolean } =
    datasets[datasetKey];
  return (
    (dataset.source === "madeUp" || !!dataset.mayChange) &&
    animates(chart.shape) &&
    !chart.still
  );
};
