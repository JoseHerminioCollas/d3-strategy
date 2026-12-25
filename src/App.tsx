import { useEffect, useState } from "react";
import { charts, type ChartType } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { useHash } from "@hooks/useHash";
import { useReducedMotion } from "@hooks/useReducedMotion";
import About from "@components/About";
import AnimateControl from "@components/AnimateControl";
import Footer from "@components/Footer";
import Header from "@components/Header";
import Reveal from "@components/Reveal";
import ChoiceControl from "@components/ChoiceControl";
import { choicesFrom, groupedChoices } from "@components/choices";
import D3OwnsDom from "./dom-strategies/D3OwnsDom";
import { jitterShaped } from "./jitter";
import { credits } from "./credits";
import { chartAnimates, datasetsFor, fits } from "./matching";
import {
  about,
  aboutLink,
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
 *
 * The data set's label is the chart's title: it says what is measured, so
 * the chart's own scales give only the unit.
 */
const App = () => {
  const [chartType, setChartType] = useState<ChartType>("histogram");
  const [datasetKey, setDatasetKey] = useState<DatasetKey>("bitcoinReturns");
  const [sizeKey, setSizeKey] = useState<SizeKey>("medium");
  // The data keeps its shape tag, so the strategy can check it fits the chart.
  const [data, setData] = useState<ShapedData>(datasets.bitcoinReturns);
  const [animationOn, setAnimationOn] = useState(false);
  const onAbout = useHash() === aboutLink.url;
  // With the system asking for less motion, charts change at once.
  const reducedMotion = useReducedMotion();

  const selectDataset = (key: DatasetKey, type = chartType) => {
    setDatasetKey(key);
    setData(datasets[key]);
    // A chart or data set that offers no animation turns it off.
    if (!chartAnimates(type, key)) setAnimationOn(false);
  };

  const selectChart = (type: ChartType) => {
    setChartType(type);
    if (!fits(type, datasetKey)) selectDataset(datasetsFor(type)[0], type);
    else if (!chartAnimates(type, datasetKey)) setAnimationOn(false);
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

  // How to read this data on this chart, where it needs saying.
  const notes: Partial<Record<ChartType, string>> =
    "notes" in dataset ? dataset.notes : {};
  const note = notes[chartType];

  return (
    <>
      <Header
        {...site}
        logo={`${import.meta.env.BASE_URL}logo.svg`}
        about={aboutLink}
      />
      {onAbout ? (
        <>
          <About {...about} credits={credits} />
          <Footer {...site} />
        </>
      ) : (
        <>
          <main className="layout">
            <hgroup className="chart-heading">
              <h2 className="chart-title">
                {dataset.label}{" "}
                <span className="chart-type">{charts[chartType].label}</span>
              </h2>
              {note && <p className="chart-note">{note}</p>}
            </hgroup>
            <D3OwnsDom
              data={data}
              chartType={chartType}
              options={{
                ...chartOptions[chartType],
                ...("unit" in dataset ? { unit: dataset.unit } : {}),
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
              selected={datasetKey}
              onSelect={(key) => selectDataset(key)}
            />
            <ChoiceControl
              title={messages.size}
              choices={sizeChoices}
              selected={sizeKey}
              onSelect={setSizeKey}
            />
            {/* Offered only when the data can move, and neither the chart nor
              the data set is still. */}
            <Reveal open={chartAnimates(chartType, datasetKey)}>
              <AnimateControl
                label={messages.animate}
                animationOn={animationOn}
                setAnimationOn={setAnimationOn}
              />
            </Reveal>
          </div>
        </>
      )}
    </>
  );
};

export default App;
