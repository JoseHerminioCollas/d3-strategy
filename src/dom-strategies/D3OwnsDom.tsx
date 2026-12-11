import type { ChartFactory, ChartSize } from "@charts/contract";
import { charts, type ChartType } from "@charts/registry";
import type { ShapedData } from "@charts/shapes";
import { useChart } from "@hooks/useChart";

type D3OwnsDomProps = {
  /** The data, tagged with its shape. It must be the shape the chart draws. */
  data: ShapedData;
  chartType: ChartType;
  size: ChartSize;
};

/**
 * The "D3 owns the DOM" strategy (DOM_STRATEGIES.md). The chart is a plain
 * D3 module that follows the chart contract (CONTRACT.md); this component
 * only gives it a place in the page through useChart. D3 joins and
 * transitions update the chart in place when `data` changes.
 *
 * `size` sets the chart's drawing size and the width it is shown at.
 */
const D3OwnsDom = ({ data, chartType, size }: D3OwnsDomProps) => {
  const { label, shape, factory } = charts[chartType];
  if (data.shape !== shape) {
    throw new Error(`${label} draws ${shape} data, not ${data.shape}`);
  }
  // The check above pairs the factory with its data; TypeScript cannot
  // follow that across two unions, so the factory is widened here.
  const chartFactory = factory as ChartFactory<ShapedData["data"]>;
  const ref = useChart(chartFactory, size, data.data, {
    label: `${label} of ${data.data.length} values`,
  });
  return <div ref={ref} className="chart-host" style={{ width: size.width }} />;
};

export default D3OwnsDom;
