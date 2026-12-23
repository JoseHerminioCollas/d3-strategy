import densityChart from "@charts/numbers/densityChart";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const values = [1, 2, 2, 3, 3, 3, 4, 4, 5];

describeChartContract(
  "densityChart",
  densityChart,
  {
    data: values,
    changed: values.map((v) => v * 2),
    empty: [],
    marks: "path.density",
  },
  testOptions,
);

const make = () => densityChart({ width: 300, height: 300, ...testOptions });

/** The x of the curve's highest point (the smallest y on screen). */
const peakX = (chart: Element) => {
  const points = Array.from(
    chart
      .querySelector("path.density-line")!
      .getAttribute("d")!
      .matchAll(/([-\d.e]+),([-\d.e]+)/g),
    (m) => [Number(m[1]), Number(m[2])],
  );
  return points.reduce((top, p) => (p[1] < top[1] ? p : top))[0];
};

test("draws one curve and a rug tick per value", () => {
  const chart = make();
  chart.update(values);
  expect(chart.querySelectorAll("path.density")).toHaveLength(1);
  expect(chart.querySelectorAll("line.rug-tick")).toHaveLength(values.length);
});

test("peaks where the values bunch", () => {
  const chart = make();
  chart.update([10, 50, 51, 52, 53, 54, 90]);
  const x = (v: number) => {
    const tick = Array.from(chart.querySelectorAll("line.rug-tick"))[
      [10, 50, 51, 52, 53, 54, 90].indexOf(v)
    ];
    return Number(tick.getAttribute("x1"));
  };
  expect(peakX(chart)).toBeGreaterThan(x(50));
  expect(peakX(chart)).toBeLessThan(x(54));
});

test("draws equal values without dividing by zero", () => {
  const chart = make();
  chart.update([7, 7, 7]);
  expect(chart.querySelector("path.density")!.getAttribute("d")).not.toMatch(
    /NaN/,
  );
});

test("draws the curve only over the data's range", () => {
  const chart = make();
  chart.update([0, 20, 50, 50, 60, 100]);
  const xs = Array.from(
    chart
      .querySelector("path.density")!
      .getAttribute("d")!
      .matchAll(/([-\d.e]+),([-\d.e]+)/g),
    (m) => Number(m[1]),
  );
  const ticks = Array.from(chart.querySelectorAll("line.rug-tick"), (t) =>
    Number(t.getAttribute("x1")),
  );
  expect(Math.min(...xs)).toBeCloseTo(Math.min(...ticks));
  expect(Math.max(...xs)).toBeCloseTo(Math.max(...ticks));
  const axis = Array.from(
    chart.querySelectorAll(".tick text"),
    (t) => t.textContent,
  );
  expect(axis[0]).toBe("0");
  expect(axis[axis.length - 1]).toBe("100");
});

test("gives the curve and each rug tick hover text", () => {
  const chart = make();
  chart.update(values);
  expect(chart.querySelector("g.density-shape > title")!.textContent).toBe(
    "9 values, from 1 to 5",
  );
  expect(
    Array.from(
      chart.querySelectorAll("line.rug-tick > title"),
      (t) => t.textContent,
    ),
  ).toEqual(values.map(String));
});
