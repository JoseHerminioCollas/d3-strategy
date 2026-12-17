import pieChart from "@charts/pieChart";
import { describeChartContract } from "./chartContract";
import { pieOptions } from "./options";

const fruit = [
  { label: "Apples", value: 3 },
  { label: "Bananas", value: 5 },
  { label: "Cherries", value: 2 },
];

describeChartContract(
  "pieChart",
  pieChart,
  {
    data: fruit,
    changed: fruit.map((d, i) => ({ ...d, value: i + 1 })),
    empty: [],
    marks: "path.slice",
  },
  pieOptions,
);

const make = (hole = 0) =>
  pieChart({ width: 300, height: 300, ...pieOptions, hole });

test("draws one labelled slice per value", () => {
  const chart = make();
  chart.update(fruit);
  expect(chart.querySelectorAll("path.slice")).toHaveLength(3);
  expect(
    Array.from(
      chart.querySelectorAll("text.slice-label"),
      (t) => t.textContent,
    ),
  ).toEqual(["Apples", "Bananas", "Cherries"]);
});

test("keeps a slice's node when the order of values changes", () => {
  const chart = make();
  chart.update(fruit);
  const bananas = chart.querySelectorAll("path.slice")[1];
  chart.update([fruit[1], fruit[0]]);
  expect(chart.querySelector("path.slice")).toBe(bananas);
});

test("hides the labels of narrow slices and draws negative values as empty", () => {
  const chart = make();
  chart.update([
    { label: "big", value: 100 },
    { label: "tiny", value: 1 },
    { label: "negative", value: -5 },
  ]);
  const [big, tiny, negative] = Array.from(
    chart.querySelectorAll("text.slice-label"),
  );
  expect(big.getAttribute("display")).toBeNull();
  expect(tiny.getAttribute("display")).toBe("none");
  expect(negative.getAttribute("display")).toBe("none");
  expect(chart.querySelector("path.slice")!.getAttribute("d")).not.toMatch(
    /NaN/,
  );
});

test("gives slices palette colors in turn, the last one unlike the first", () => {
  const colors = (n: number) => {
    const chart = make();
    chart.update(
      Array.from({ length: n }, (_, i) => ({ label: `s${i}`, value: 1 })),
    );
    return Array.from(chart.querySelectorAll("path.slice"), (p) =>
      p.getAttribute("data-color"),
    );
  };
  expect(colors(8)).toEqual(["1", "2", "3", "4", "5", "6", "1", "2"]);
  // 7 slices: the 7th would be color 1 again, next to the 1st.
  expect(colors(7)).toEqual(["1", "2", "3", "4", "5", "6", "2"]);
  expect(colors(1)).toEqual(["1"]);
});

test("draws a donut when given a hole, and a pie again without one", () => {
  // With duration 0 a slice's path is drawn at once. A pie's slices meet
  // at the centre; a donut's are rings, two arcs each.
  const arcs = (chart: ReturnType<typeof make>) =>
    (chart.querySelector("path.slice")!.getAttribute("d")!.match(/A/g) ?? [])
      .length;
  const donut = make(0.5);
  donut.update(fruit);
  expect(arcs(donut)).toBe(2);
  donut.update(fruit, { ...pieOptions, hole: 0 });
  expect(arcs(donut)).toBe(1);
});
