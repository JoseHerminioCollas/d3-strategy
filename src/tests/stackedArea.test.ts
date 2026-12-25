import stackedArea from "@charts/series/stackedArea";
import { textWidthAt, tickSize } from "@charts/core/labelParts";
import { describeChartContract } from "./chartContract";
import { stackedAreaOptions } from "./options";
import { emptySeries, quarters, quartersChanged, weeks } from "./series";

describeChartContract(
  "stackedArea",
  stackedArea,
  {
    data: quarters,
    changed: quartersChanged,
    empty: emptySeries,
    marks: "path.stack-area",
  },
  stackedAreaOptions,
);

const make = (offset: "none" | "wiggle" = "none") =>
  stackedArea({ width: 300, height: 300, ...stackedAreaOptions, offset });

test("draws an area per series, named in a key and in hover text", () => {
  const chart = make();
  chart.update(weeks);
  const areas = Array.from(chart.querySelectorAll("path.stack-area"));
  expect(areas).toHaveLength(2);
  for (const a of areas) expect(a.getAttribute("d")).not.toMatch(/NaN/);
  expect(areas.map((a) => a.querySelector("title")!.textContent)).toEqual([
    expect.stringMatching(/^Phone: up to \d+$/),
    expect.stringMatching(/^Tablet: up to \d+$/),
  ]);
  expect(chart.querySelectorAll(".key-entry")).toHaveLength(2);
});

test("a streamgraph has no value axis; the stacked area has one", () => {
  const stacked = make("none");
  stacked.update(quarters);
  const stream = make("wiggle");
  stream.update(quarters);
  // Both draw x ticks; only the stacked area adds value ticks.
  expect(stacked.querySelectorAll(".tick").length).toBeGreaterThan(
    stream.querySelectorAll(".tick").length,
  );
  expect(stream.querySelectorAll("path.stack-area")).toHaveLength(2);
});

test("moves the value axis in for long numbers", () => {
  const chart = stackedArea({
    width: 300,
    height: 300,
    ...stackedAreaOptions,
    locale: "en-US",
  });
  const axisX = () =>
    Math.max(
      ...Array.from(chart.querySelectorAll("svg > g"), (g) =>
        Number(
          /^translate\(([-\d.e]+),0\)/.exec(
            g.getAttribute("transform") ?? "",
          )?.[1] ?? 0,
        ),
      ),
    );
  chart.update(quarters);
  expect(axisX()).toBe(30);
  chart.update({
    ...quarters,
    series: quarters.series.map((s) => ({
      ...s,
      values: s.values.map((v) => v * 100),
    })),
  });
  // Room for "6,000", its tick and a gap.
  expect(axisX()).toBeGreaterThanOrEqual(textWidthAt("6,000", tickSize) + 6);
});
