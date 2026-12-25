// The names and values listed on the page about a chart (#35).
import { charts, type ChartType } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { chartTexts } from "../chartTexts";
import { datasetsFor } from "../matching";
import { chartOptions, datasets, sizes } from "../presets";

test.each(Object.keys(charts) as ChartType[])(
  "%s: lists its names and values",
  (type) => {
    const data = datasets[datasetsFor(type)[0]] as ShapedData;
    const options = { ...chartOptions[type], label: "" };
    const texts = chartTexts(type, data, options, sizes.medium.size);
    expect(texts.length).toBeGreaterThan(3);
    for (const text of texts) expect(text).not.toMatch(/NaN|undefined/);
  },
);
