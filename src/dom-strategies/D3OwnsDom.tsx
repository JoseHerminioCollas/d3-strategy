import type { ChartFactory, ChartSize } from "@charts/contract";
import { charts, type ChartType } from "@charts/registry";
import { useChart } from "@hooks/useChart";

type D3OwnsDomProps = {
  data: number[];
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
  const { label, factory } = charts[chartType];
  const chartFactory: ChartFactory<number[]> = factory;
  const ref = useChart(chartFactory, size, data, {
    label: `${label} of ${data.length} values`,
  });
  return <div ref={ref} className="chart-host" style={{ width: size.width }} />;
};

export default D3OwnsDom;
