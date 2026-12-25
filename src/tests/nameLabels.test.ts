// Names on a chart have hover text of their own (#58).
import type { ChartFactory } from "@charts/core/contract";
import { charts, type ChartType } from "@charts/core/registry";
import { datasetsFor } from "../matching";
import { chartOptions, datasets, sizes } from "../presets";

const named: ChartType[] = [
  ...(["adjacencyMatrix", "heatmap", "sankey"] as const),
  ...(["radialBar", "chord", "pie", "donut"] as const),
];

test.each(named)(
  "%s: every name has hover text that starts with it",
  (type) => {
    const factory = charts[type].factory as unknown as ChartFactory<unknown>;
    const chart = factory({
      ...sizes.medium.size,
      ...chartOptions[type],
      duration: 0,
      label: "",
    });
    const { data } = datasets[datasetsFor(type)[0]];
    chart.update(data);
    chart.update(data);
    const names = [...chart.querySelectorAll("g.name-label")];
    expect(names.length).toBeGreaterThan(3);
    for (const g of names) {
      expect(g.children).toHaveLength(2);
      const name = g
        .querySelector("text")!
        .textContent!.replace(/ [\d.,]+$/, "");
      expect(g.querySelector("title")!.textContent!.startsWith(name)).toBe(
        true,
      );
    }
  },
);
