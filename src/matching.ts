// Which data sets each chart can draw: a data set fits a chart when both
// have the same shape (src/charts/shapes.ts).
import { charts, type ChartType } from "@charts/registry";
import { datasets, type DatasetKey } from "./presets";

const datasetKeys = Object.keys(datasets) as DatasetKey[];

export const fits = (chartType: ChartType, datasetKey: DatasetKey) =>
  charts[chartType].shape === datasets[datasetKey].shape;

/** The data sets a chart can draw, in preset order. */
export const datasetsFor = (chartType: ChartType): DatasetKey[] =>
  datasetKeys.filter((key) => fits(chartType, key));
