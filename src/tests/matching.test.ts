import { charts, type ChartType } from "@charts/registry";
import { datasetsFor, fits } from "../matching";
import { datasets, type DatasetKey } from "../presets";

const chartTypes = Object.keys(charts) as ChartType[];
const datasetKeys = Object.keys(datasets) as DatasetKey[];

test.each(chartTypes)("%s is only offered data of its own shape", (type) => {
  const offered = datasetsFor(type);
  expect(offered.length).toBeGreaterThan(0);
  for (const key of offered) {
    expect(datasets[key].shape).toBe(charts[type].shape);
  }
});

test("every data set can be drawn by some chart", () => {
  for (const key of datasetKeys) {
    expect(chartTypes.some((type) => fits(type, key))).toBe(true);
  }
});

test("the presets cover at least two shapes", () => {
  const shapes = new Set(datasetKeys.map((key) => datasets[key].shape));
  expect(shapes.size).toBeGreaterThanOrEqual(2);
});

test("every series data set has one value per x in each series", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "series") continue;
    for (const s of set.data.series) {
      expect(s.values).toHaveLength(set.data.x.length);
    }
  }
});
