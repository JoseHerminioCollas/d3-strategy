import stackedBar from "@charts/series/stackedBar";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { emptySeries, quarters, quartersChanged } from "./series";

describeChartContract(
  "stackedBar",
  stackedBar,
  {
    data: quarters,
    changed: quartersChanged,
    empty: emptySeries,
    marks: "rect.stack-piece",
  },
  testOptions,
);

const make = () => stackedBar({ width: 300, height: 300, ...testOptions });

test("stacks each x's pieces on each other, in series order", () => {
  const chart = make();
  chart.update(quarters);
  const layers = chart.querySelectorAll("g.stack-layer");
  expect(layers).toHaveLength(2);
  const first = (layer: Element) => layer.querySelector("rect")!;
  const apples = first(layers[0]);
  const figs = first(layers[1]);
  // Figs sits right on top of Apples.
  expect(
    Number(figs.getAttribute("y")) + Number(figs.getAttribute("height")),
  ).toBeCloseTo(Number(apples.getAttribute("y")), 6);
  expect(figs.querySelector("title")!.textContent).toBe("Figs, Q1: 10");
});

test("stacks negative values down from zero", () => {
  const chart = make();
  chart.update({
    x: ["a"],
    series: [
      { name: "Up", values: [10] },
      { name: "Down", values: [-5] },
    ],
  });
  const [up, down] = Array.from(chart.querySelectorAll("rect.stack-piece"));
  expect(Number(down.getAttribute("y"))).toBeCloseTo(
    Number(up.getAttribute("y")) + Number(up.getAttribute("height")),
    6,
  );
});
