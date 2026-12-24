import beeswarm from "@charts/numbers/beeswarm";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

const values = [1, 2, 2, 3, 3, 3, 4, 5];

describeChartContract(
  "beeswarm",
  beeswarm,
  {
    data: values,
    changed: values.map((v) => v * 2),
    empty: [],
    marks: "circle.point",
  },
  testOptions,
);

const make = () => beeswarm({ width: 300, height: 300, ...testOptions });

const centres = (chart: Element) =>
  Array.from(chart.querySelectorAll("circle.point"), (c) => {
    const [, x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/.exec(
      c.getAttribute("transform")!,
    )!;
    return { x: Number(x), y: Number(y), r: Number(c.getAttribute("r")) };
  });

test("draws one dot per value, ordered along the axis by value", () => {
  const chart = make();
  chart.update([3, 1, 2]);
  const [three, one, two] = centres(chart);
  expect(one.x).toBeLessThan(two.x);
  expect(two.x).toBeLessThan(three.x);
});

test("no two dots overlap, however many values are equal", () => {
  const chart = make();
  chart.update([5, 5, 5, 5, 5, 5, 6, 6, 4, 5.1, 4.9]);
  const dots = centres(chart);
  for (const [i, a] of dots.entries())
    for (const b of dots.slice(i + 1))
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
        a.r + b.r - 1e-6,
      );
});

test("puts a lone value on the centre line", () => {
  const chart = make();
  chart.update([1, 50, 100]);
  expect(centres(chart).map((d) => d.y)).toEqual([150, 150, 150]);
});

test("gives each dot its value as hover text", () => {
  const chart = make();
  chart.update([1.5, 2, 30]);
  expect(
    Array.from(
      chart.querySelectorAll("circle.point > title"),
      (t) => t.textContent,
    ),
  ).toEqual(["1.5", "2", "30"]);
});

test("shrinks the dots of a long data set, so the swarm clears the axis", () => {
  const chart = make();
  chart.update([1, 2, 3]);
  const full = centres(chart)[0].r;
  // 400 values, most of them close to the middle.
  const many = Array.from({ length: 400 }, (_, i) => ((i - 200) / 40) ** 3);
  const fresh = make();
  fresh.update(many);
  const dots = centres(fresh);
  const { margin } = testOptions;
  expect(dots).toHaveLength(400);
  expect(dots[0].r).toBeLessThan(full);
  for (const { y, r } of dots) {
    expect(y - r).toBeGreaterThanOrEqual(margin - 1e-6);
    expect(y + r).toBeLessThanOrEqual(300 - margin + 1e-6);
  }
});
