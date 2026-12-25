/** What is measured, then the type of chart on a background of its own. */
const ChartTitle = ({ title, chart }: { title: string; chart: string }) => (
  <h2 className="chart-title">
    {title} <span className="chart-type">{chart}</span>
  </h2>
);

export default ChartTitle;
