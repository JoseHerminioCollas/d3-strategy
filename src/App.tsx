import { useEffect, useState } from "react";
import { charts, type ChartType } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { useReducedMotion } from "@hooks/useReducedMotion";
import AnimateControl from "@components/AnimateControl";
import Footer from "@components/Footer";
import Reveal from "@components/Reveal";
import ChoiceControl from "@components/ChoiceControl";
import { choicesFrom, groupedChoices } from "@components/choices";
import D3OwnsDom from "./dom-strategies/D3OwnsDom";
import { jitterShaped } from "./jitter";
import { chartAnimates, datasetsFor, fits } from "./matching";
import {
  animation,
  chartOptions,
  datasets,
  messages,
  site,
  sizes,
  type DatasetKey,
  type SizeKey,
} from "./presets";
import "@styles/App.css";
import "@styles/chart.css";

const chartChoices = groupedChoices(
  charts,
  (type) => charts[type].shape,
  messages.chartGroups,
);
const datasetChoices = choicesFrom(datasets);
const sizeChoices = choicesFrom(sizes);

/**
 * Owns the data, the chart size and the controls. Each strategy component
 * only receives them as props, so the same controls drive any strategy.
 *
 * Only data sets the chart can draw are offered. Switching to a chart that
 * cannot draw the current data set also switches to the first one it can.
 */
const App = () => {
  const [chartType, setChartType] = useState<ChartType>("histogram");
  const [datasetKey, setDatasetKey] = useState<DatasetKey>("sample");
  const [sizeKey, setSizeKey] = useState<SizeKey>("medium");
  // The data keeps its shape tag, so the strategy can check it fits the chart.
  const [data, setData] = useState<ShapedData>(datasets.sample);
  const [animationOn, setAnimationOn] = useState(false);
  // With the system asking for less motion, charts change at once.
  const reducedMotion = useReducedMotion();

  const selectDataset = (key: DatasetKey) => {
    setDatasetKey(key);
    setData(datasets[key]);
  };

  const selectChart = (type: ChartType) => {
    setChartType(type);
    if (!fits(type, datasetKey)) selectDataset(datasetsFor(type)[0]);
    // A chart that offers no animation turns it off.
    if (!chartAnimates(type)) setAnimationOn(false);
  };

  const dataset = datasets[datasetKey];
  const maxStep =
    ("maxStep" in dataset ? dataset.maxStep : undefined) ?? animation.maxStep;

  useEffect(() => {
    if (!animationOn) return;
    // Functional update: each tick starts from the latest data.
    const id = setInterval(
      () => setData((d) => jitterShaped(d, maxStep)),
      animation.intervalMs,
    );
    return () => clearInterval(id);
  }, [animationOn, maxStep]);

  return (
    <>
      <header className="site-header">
        <h1>
          <img
            className="logo"
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
          />
          D3 Strategy
        </h1>
        <div id="controls" role="group" aria-label={messages.controls}>
          <ChoiceControl
            title={messages.chart}
            choices={chartChoices}
            selected={chartType}
            onSelect={selectChart}
          />
          <ChoiceControl
            title={messages.data}
            choices={datasetChoices.filter(({ value }) =>
              fits(chartType, value),
            )}
            allChoices={datasetChoices}
            selected={datasetKey}
            onSelect={selectDataset}
          />
          <ChoiceControl
            title={messages.size}
            choices={sizeChoices}
            selected={sizeKey}
            onSelect={setSizeKey}
          />
          {/* Only charts whose data can move, and that are not still,
              offer the animation. */}
          <Reveal open={chartAnimates(chartType)}>
            <AnimateControl
              label={messages.animate}
              animationOn={animationOn}
              setAnimationOn={setAnimationOn}
            />
          </Reveal>
        </div>
      </header>
      <main className="layout">
        <D3OwnsDom
          data={data}
          chartType={chartType}
          options={{
            ...chartOptions[chartType],
            // Options that suit the data set replace the chart's own.
            ...("options" in dataset ? dataset.options : {}),
            // Changes drawn at once, not moved (CONTRACT.md rule 12).
            ...(reducedMotion ? { duration: 0 } : {}),
            label: messages.chartName(charts[chartType].label, data),
          }}
          size={sizes[sizeKey].size}
          fill={"fill" in sizes[sizeKey]}
        />
      </main>
      <Footer {...site} />
    </>
  );
};

export default App;
