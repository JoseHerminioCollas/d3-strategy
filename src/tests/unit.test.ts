// The unit of the values, written beside them (#58).
import type { ChartFactory } from "@charts/core/contract";
import { charts, type ChartType } from "@charts/core/registry";
import { datasetsFor } from "../matching";
import { chartOptions, datasets, sizes } from "../presets";
import { testOptions } from "./options";

const draw = (type: ChartType, unit?: string) => {
  const factory = charts[type].factory as unknown as ChartFactory<unknown>;
  const all = { ...testOptions, ...chartOptions[type], duration: 0, label: "" };
  const { data } = datasets[datasetsFor(type)[0]];
  const chart = factory({ ...sizes.medium.size, ...all, unit });
  chart.update(data);
  return {
    chart,
    unit: () => chart.querySelector(".unit")?.textContent,
    update: (next?: string) => chart.update(data, { ...all, unit: next }),
    hover: () =>
      [...chart.querySelectorAll("title")].map((t) => t.textContent).join("\n"),
  };
};

/** Charts that write their values, on an axis, in a key or on rings. */
const written: ChartType[] = [
  ...(["histogram", "boxPlot", "density", "beeswarm"] as const),
  ...(["bar", "pie", "donut", "radialBar"] as const),
  ...(["timeSeries", "line", "area"] as const),
  ...(["multiLine", "groupedBar", "stackedBar", "stackedArea"] as const),
];

test.each(written)("%s writes the unit by its values", (type) => {
  const { chart, unit, update } = draw(type, "euros");
  expect(unit()).toBe("euros");
  update("dollars");
  expect(unit()).toBe("dollars");
  // Without one, it takes no room: the chart is as if it never had it.
  update(undefined);
  expect(unit()).toBeUndefined();
  expect(chart.innerHTML).toBe(draw(type).chart.innerHTML);
});

test.each(["chord", "ridgeline", "streamgraph", "bump"] as const)(
  "%s writes no values, so its unit is only in the hover text",
  (type) => {
    const { unit, hover } = draw(type, "euros");
    expect(unit()).toBeUndefined();
    if (type !== "streamgraph") expect(hover()).toMatch(/\d euros/);
  },
);

test("the calendar's key has the unit after its largest value", () => {
  const { chart } = draw("calendar", "euros");
  expect(chart.querySelector(".level-key")).toHaveTextContent(/\d euros$/);
});

test("the radial bar's unit is over its outermost value", () => {
  const { chart } = draw("radialBar", "euros");
  const values = [...chart.querySelectorAll(".ring text")].map((t) =>
    Number(t.getAttribute("y")),
  );
  const unit = chart.querySelector(".unit")!;
  const [x, y] = unit
    .getAttribute("transform")!
    .match(/-?[\d.]+/g)!
    .map(Number);
  // In the middle, like the values, and just over the top one.
  const width = Number(unit.querySelector("rect")!.getAttribute("width"));
  expect(x + width / 2).toBeCloseTo(0);
  expect(y).toBeLessThan(Math.min(...values));
  expect(y).toBeGreaterThan(Math.min(...values) - 20);
});

test("the Sankey's unit, from its data, is under its largest amount", () => {
  const { chart, unit } = draw("sankey");
  expect(unit()).toBe("billion US$");
  const at = (el: Element) => el.getAttribute("transform");
  expect(at(chart.querySelector(".flow-unit")!)).toBe(
    at(
      [...chart.querySelectorAll(".flow-name")].find(
        (n) => n.textContent === "Tether 193",
      )!,
    ),
  );
});

test("hover text gives the unit after a value", () => {
  for (const type of ["bar", "pie", "boxPlot", "line", "beeswarm"] as const)
    expect(draw(type, "euros").hover()).toMatch(/\d euros/);
});
