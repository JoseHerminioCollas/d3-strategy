// Which data sets each chart can draw: a data set fits a chart when both
// have the same shape (src/charts/core/shapes.ts). Also whether a chart offers
// the demo animation.
import { charts, type ChartType } from "@charts/core/registry";
import { animates } from "./jitter";
import { datasets, type DatasetKey } from "./presets";

const datasetKeys = Object.keys(datasets) as DatasetKey[];

export const fits = (chartType: ChartType, datasetKey: DatasetKey) =>
  charts[chartType].shape === datasets[datasetKey].shape;

/** The data sets a chart can draw, in preset order. */
export const datasetsFor = (chartType: ChartType): DatasetKey[] =>
  datasetKeys.filter((key) => fits(chartType, key));

/**
 * Whether the chart offers the demo animation: its shape's data can move
 * (`animates`) and the chart is not marked `still`.
 */
export const chartAnimates = (chartType: ChartType) => {
  const chart: { shape: (typeof charts)[ChartType]["shape"]; still?: boolean } =
    charts[chartType];
  return animates(chart.shape) && !chart.still;
};
