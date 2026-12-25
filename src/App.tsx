import { useEffect, useState, useRef } from "react";
import { charts, type ChartType } from "@charts/core/registry";
import type { ShapedData } from "@charts/core/shapes";
import { useHash } from "@hooks/useHash";
import { useReducedMotion } from "@hooks/useReducedMotion";
import About from "@components/About";
import AnimateControl from "@components/AnimateControl";
import AboutChart from "@components/AboutChart";
import ChartTitle from "@components/ChartTitle";
import Footer from "@components/Footer";
import { docsUrl } from "@charts/core/docs";
import Header from "@components/Header";
import Reveal from "@components/Reveal";
import ChoiceControl from "@components/ChoiceControl";
import { choicesFrom, groupedChoices } from "@components/choices";
import D3OwnsDom from "./dom-strategies/D3OwnsDom";
import { jitterShaped } from "./jitter";
import { chartTexts } from "./chartTexts";
import { credits } from "./credits";
import { chartAnimates, datasetsFor, fits } from "./matching";
import {
  about,
  aboutLink,
  animation,
  chartInfo,
  chartOptions,
  datasets,
  messages,
  site,
  sizes,
  startSize,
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
  const [sizeKey, setSizeKey] = useState<SizeKey>(() =>
    window.matchMedia?.(startSize.phone).matches
      ? startSize.onPhone
      : startSize.elsewhere,
  );
  // The data keeps its shape tag, so the strategy can check it fits the chart.
  const [data, setData] = useState<ShapedData>(datasets.bitcoinReturns);
  const [animationOn, setAnimationOn] = useState(false);
  const infoButton = useRef<HTMLAnchorElement>(null);
  const hash = useHash();
  const onChartInfo = hash === chartInfo.url;
  // With the system asking for less motion, charts change at once.
  const reducedMotion = useReducedMotion();

  const selectDataset = (key: DatasetKey, type = chartType) => {
    setDatasetKey(key);
    setData(datasets[key]);
    // Real data, and a chart that offers no animation, turn it off.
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
    // The text about a chart holds still, and has no Animate to stop it.
    if (!animationOn || onChartInfo) return;
    // Functional update: each tick starts from the latest data.
    const id = setInterval(
      () => setData((d) => jitterShaped(d, maxStep)),
      animation.intervalMs,
    );
    return () => clearInterval(id);
  }, [animationOn, onChartInfo, maxStep]);

  // How to read this data on this chart, where it needs saying.
  const notes: Partial<Record<ChartType, string>> =
    "notes" in dataset ? dataset.notes : {};
  const note = notes[chartType];
  const options = {
    ...chartOptions[chartType],
    ...("unit" in dataset ? { unit: dataset.unit } : {}),
    // Options that suit the data set replace the chart's own.
    ...("options" in dataset ? dataset.options : {}),
    // Changes drawn at once, not moved (CONTRACT.md rule 12).
    ...(reducedMotion ? { duration: 0 } : {}),
    label: messages.chartName(charts[chartType].label, data),
  };

  return (
    <>
      <Header
        {...site}
        logo={`${import.meta.env.BASE_URL}logo.svg`}
        about={aboutLink}
      />
      {hash === aboutLink.url ? (
        <>
          <About {...about} credits={credits} />
          <Footer {...site} />
        </>
      ) : (
        <>
          <main className={onChartInfo ? "layout title-only" : "layout"}>
            <hgroup className="chart-heading">
              <ChartTitle
                title={dataset.label}
                chart={charts[chartType].label}
              />
              {note && <p className="chart-note">{note}</p>}
            </hgroup>
            {!onChartInfo && (
              <D3OwnsDom
                data={data}
                chartType={chartType}
                options={options}
                size={sizes[sizeKey].size}
                fill={"fill" in sizes[sizeKey]}
              />
            )}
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
            {/* The text about a chart has no size, and nothing to animate: the
 controls for them are disabled, not hidden, so none move. */}
            <ChoiceControl
              title={messages.size}
              choices={sizeChoices}
              selected={sizeKey}
              onSelect={setSizeKey}
              disabled={onChartInfo}
            />
            {/* Offered only when the data can move, and neither the chart nor
              the data set is still. */}
            <Reveal open={chartAnimates(chartType, datasetKey)}>
              <AnimateControl
                label={messages.animate}
                animationOn={animationOn}
                setAnimationOn={setAnimationOn}
                disabled={onChartInfo}
              />
            </Reveal>
            {/* Opens the text in the chart's place, and closes it again. */}
            <a
              className="button-link"
              ref={infoButton}
              aria-current={onChartInfo ? "page" : undefined}
              href={onChartInfo ? about.close.url : chartInfo.url}
            >
              {chartInfo.label}
            </a>
          </div>
          {/* After the controls, so Tab goes from the button into the text;
 shown over them, in the chart's place (App.css). */}
          {onChartInfo && (
            <AboutChart
              label={chartInfo.label}
              opener={infoButton}
              about={charts[chartType].about}
              uses={charts[chartType].uses.map((name) => ({
                name: `d3.${name}`,
                url: docsUrl(name),
              }))}
              readMore={charts[chartType].readMore}
              values={chartTexts(chartType, data, options, sizes[sizeKey].size)}
              text={chartInfo}
              close={about.close}
            />
          )}
        </>
      )}
    </>
  );
};

export default App;
