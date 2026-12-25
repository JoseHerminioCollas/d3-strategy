// Every chart with every data set it is offered, with the options the app
// gives it: each pair draws, and every place it draws at is a number.
import type { ChartFactory } from "@charts/core/contract";
import { charts, type ChartType } from "@charts/core/registry";
import { datasetsFor } from "../matching";
import { chartOptions, datasets, sizes } from "../presets";

const pairs = (Object.keys(charts) as ChartType[]).flatMap((type) =>
  datasetsFor(type).map((key) => [type, key] as const),
);

const marks = "path, circle, rect, line, text";

test.each(pairs)("%s draws %s", (type, key) => {
  const dataset = datasets[key];
  // The pair has one shape (matching.ts), which the types can't follow.
  const factory = charts[type].factory as unknown as ChartFactory<unknown>;
  for (const { size } of [sizes.small, sizes.medium, sizes.wide]) {
    const chart = factory({
      ...size,
      ...chartOptions[type],
      ...("unit" in dataset ? { unit: dataset.unit } : {}),
      ...("options" in dataset ? dataset.options : {}),
      duration: 0,
      label: type,
    });
    chart.update(dataset.data);
    expect(chart.querySelectorAll(marks).length).toBeGreaterThan(2);
    expect(chart.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
    chart.destroy();
  }
});
