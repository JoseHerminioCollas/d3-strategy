// The names and values in a chart, for the page about it.
import type { ChartFactory, ChartSize } from "@charts/core/contract";
import { charts, type ChartType, type OptionsOf } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { hoverTexts } from "@charts/core/tooltip";

/**
 * Every mark's hover text in a chart, with the names and values it has no
 * room to write. The chart is drawn off the page and at once, so this needs
 * none on show.
 */
export function chartTexts(
  type: ChartType,
  { data }: ShapedData,
  options: OptionsOf<ChartType>,
  size: ChartSize,
): string[] {
  // The host pairs the chart with its data and options (D3OwnsDom).
  const factory = charts[type].factory as ChartFactory<
    ShapedData["data"],
    OptionsOf<ChartType>
  >;
  const chart = factory({ ...size, ...options, duration: 0 });
  chart.update(data);
  const texts = hoverTexts(chart);
  chart.destroy();
  return texts;
}
