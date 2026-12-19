import pieChart from "@charts/labelled/pieChart";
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

test("gives slices palette colors in turn, never the same color near the wrap", () => {
  const colors = (n: number) => {
    const chart = make();
    chart.update(
      Array.from({ length: n }, (_, i) => ({ label: `s${i}`, value: 1 })),
    );
    return Array.from(chart.querySelectorAll("path.slice"), (p) =>
      Number(p.getAttribute("data-color")),
    );
  };
  const inTurn = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  expect(colors(1)).toEqual([1]);
  expect(colors(12)).toEqual(inTurn(12));
  // 13 slices: the 13th would be color 1 again, next to the 1st, and 2 is
  // the 2nd's, two places on.
  expect(colors(13)).toEqual([...inTurn(12), 3]);
  // Letter frequency: 26 slices; Y, Z and A must all differ, and so must
  // any two slices within two places of each other, all round the circle.
  for (const n of [13, 14, 24, 25, 26, 27]) {
    const c = colors(n);
    for (let i = 0; i < n; i++)
      for (let k = 1; k <= 2 && k < n; k++)
        expect(c[i], `${n} slices, ${i} and ${(i + k) % n}`).not.toBe(
          c[(i + k) % n],
        );
  }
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

test("names each slice and its value in hover text", () => {
  const chart = make();
  chart.update(fruit);
  expect(
    Array.from(
      chart.querySelectorAll("path.slice title"),
      (t) => t.textContent,
    ),
  ).toEqual(["Apples: 3", "Bananas: 5", "Cherries: 2"]);
});
