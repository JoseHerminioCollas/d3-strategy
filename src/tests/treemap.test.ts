import treemap from "@charts/hierarchy/treemap";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTree, emptyTree, tree } from "./trees";

describeChartContract(
  "treemap",
  treemap,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "g.cell" },
  testOptions,
);

const make = () => treemap({ width: 400, height: 300, ...testOptions });
const area = (g: Element) => {
  const r = g.querySelector("rect")!;
  return Number(r.getAttribute("width")) * Number(r.getAttribute("height"));
};

test("draws a box per node below the root, leaves colored by group", () => {
  const chart = make();
  chart.update(tree);
  const cells = Array.from(chart.querySelectorAll("g.cell"));
  expect(cells).toHaveLength(8);
  const colors = Object.fromEntries(
    cells.map((g) => [
      g.querySelector("title")!.textContent,
      g.getAttribute("data-color"),
    ]),
  );
  expect(colors.a1).toBe(colors["Alpha (2)"]);
  expect(colors.b1).not.toBe(colors.a1);
});

test("gives a group with more leaves a larger box", () => {
  const chart = make();
  chart.update(tree);
  const cell = (title: string) =>
    Array.from(chart.querySelectorAll("g.cell")).find(
      (g) => g.querySelector("title")!.textContent === title,
    )!;
  expect(area(cell("Alpha (2)"))).toBeGreaterThan(area(cell("Gamma (1)")));
});

test("hides names that do not fit their boxes", () => {
  const chart = treemap({ width: 80, height: 80, ...testOptions });
  chart.update(tree);
  const hidden = Array.from(chart.querySelectorAll("g.cell text")).filter(
    (t) => t.getAttribute("display") === "none",
  );
  expect(hidden.length).toBeGreaterThan(0);
});

test("keeps a strip at the top of each group for its name", () => {
  const chart = make();
  chart.update(tree);
  const top = (title: string) => {
    const g = Array.from(chart.querySelectorAll("g.cell")).find(
      (c) => c.querySelector("title")!.textContent === title,
    )!;
    return Number(
      /translate\([-\d.]+,([-\d.]+)/.exec(g.getAttribute("transform")!)![1],
    );
  };
  expect(top("a1") - top("Alpha (2)")).toBeGreaterThanOrEqual(14);
});

test("writes a narrow, tall leaf's name upward along its side", () => {
  const chart = treemap({ width: 400, height: 200, ...testOptions });
  chart.update({
    name: "Root",
    children: [
      { name: "Narrow" },
      {
        name: "Wide",
        children: Array.from({ length: 12 }, (_, i) => ({ name: `w${i}` })),
      },
    ],
  });
  const cell = Array.from(chart.querySelectorAll("g.cell")).find(
    (g) => g.querySelector("title")!.textContent === "Narrow",
  )!;
  const text = cell.querySelector("text")!;
  expect(
    Number(cell.querySelector("rect")!.getAttribute("width")),
  ).toBeLessThan(6 * "Narrow".length);
  expect(text.getAttribute("display")).toBeNull();
  expect(text.getAttribute("transform")).toBe("rotate(-90)");
});
