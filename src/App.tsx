import { useEffect, useState } from "react";
import { charts, type ChartType } from "@charts/registry";
import AnimateControl from "@components/AnimateControl";
import ChoiceControl from "@components/ChoiceControl";
import { choicesFrom } from "@components/choices";
import D3OwnsDom from "./dom-strategies/D3OwnsDom";
import { jitter } from "./jitter";
import {
  animation,
  datasets,
  sizes,
  type DatasetKey,
  type SizeKey,
} from "./presets";
import "@styles/App.css";
import "@styles/chart.css";

const chartChoices = choicesFrom(charts);
const datasetChoices = choicesFrom(datasets);
const sizeChoices = choicesFrom(sizes);

/**
 * Owns the data, the chart size and the controls. Each strategy component
 * only receives them as props, so the same controls drive any strategy.
 */
const App = () => {
  const [chartType, setChartType] = useState<ChartType>("histogram");
  const [datasetKey, setDatasetKey] = useState<DatasetKey>("sample");
  const [sizeKey, setSizeKey] = useState<SizeKey>("medium");
  const [data, setData] = useState(datasets.sample.values);
  const [animationOn, setAnimationOn] = useState(false);

  const selectDataset = (key: DatasetKey) => {
    setDatasetKey(key);
    setData(datasets[key].values);
  };

  useEffect(() => {
    if (!animationOn) return;
    // Functional update: each tick starts from the latest data.
    const id = setInterval(
      () => setData((d) => jitter(d, animation.maxStep)),
      animation.intervalMs,
    );
    return () => clearInterval(id);
  }, [animationOn]);

  return (
    <>
      <h1>D3 Strategy</h1>
      <main className="layout">
        <D3OwnsDom
          data={data}
          chartType={chartType}
          size={sizes[sizeKey].size}
        />
        <section id="controls">
          <ChoiceControl
            title="Chart type"
            choices={chartChoices}
            selected={chartType}
            onSelect={setChartType}
          />
          <ChoiceControl
            title="Data"
            choices={datasetChoices}
            selected={datasetKey}
            onSelect={selectDataset}
          />
          <ChoiceControl
            title="Size"
            choices={sizeChoices}
            selected={sizeKey}
            onSelect={setSizeKey}
          />
          <AnimateControl
            animationOn={animationOn}
            setAnimationOn={setAnimationOn}
          />
        </section>
      </main>
    </>
  );
};

export default App;
