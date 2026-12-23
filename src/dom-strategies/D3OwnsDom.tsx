import type { ChartFactory, ChartSize } from "@charts/core/contract";
import { charts, type ChartType, type OptionsOf } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { useChart } from "@hooks/useChart";

type D3OwnsDomProps = {
  /** The data, tagged with its shape. It must be the shape the chart draws. */
  data: ShapedData;
  chartType: ChartType;
  /** The chart's complete options, including its accessible name. */
  options: OptionsOf<ChartType>;
  size: ChartSize;
  /** Whether the chart fills the room it is given instead, `size` being
   * only where it starts. */
  fill?: boolean;
};

/**
 * The "D3 owns the DOM" strategy (DOM_STRATEGIES.md). The chart is a plain
 * D3 module that follows the chart contract (CONTRACT.md); this component
 * only gives it a place in the page through useChart. D3 joins and
 * transitions update the chart in place when `data` changes.
 *
 * `size` sets the chart's drawing size and the width it is shown at; with
 * `fill`, the chart takes the host's room, width and height, instead.
 * `options` come from the host; the component adds nothing to them.
 */
const D3OwnsDom = ({
  data,
  chartType,
  options,
  size,
  fill = false,
}: D3OwnsDomProps) => {
  const { label, shape, factory } = charts[chartType];
  if (data.shape !== shape) {
    throw new Error(`${label} draws ${shape} data, not ${data.shape}`);
  }
  // The check above pairs the factory with its data, and the host pairs
  // the options with the chart type; TypeScript cannot follow that across
  // the unions, so the factory is widened here.
  const chartFactory = factory as ChartFactory<
    ShapedData["data"],
    OptionsOf<ChartType>
  >;
  const ref = useChart(chartFactory, size, data.data, options, fill);
  return fill ? (
    <div ref={ref} className="chart-host fill" />
  ) : (
    <div ref={ref} className="chart-host" style={{ width: size.width }} />
  );
};

export default D3OwnsDom;
