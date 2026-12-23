import treemap from "@charts/hierarchy/treemap";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { datasets } from "../presets";
import * as d3 from "d3";
import { minTextSize, nameSize } from "@charts/core/labelParts";
import type { TreeNode } from "@charts/core/shapes";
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

describe("names in a crowded treemap", () => {
  const drawn = (width: number) => {
    const chart = treemap({ width, height: width, ...testOptions });
    chart.update(datasets.life.data as TreeNode);
    return chart;
  };
  const shown = (chart: Element, parents: boolean) =>
    Array.from(
      chart.querySelectorAll(`g.cell${parents ? ":not(.leaf)" : ".leaf"} text`),
    ).filter((t) => t.getAttribute("display") !== "none");

  test("parents have their names in the strip along their tops", () => {
    const chart = drawn(600);
    expect(shown(chart, true).length).toBeGreaterThan(0);
    chart.destroy();
  });

  test("a parent's strip has room for its name's letters, tails and all", () => {
    const chart = drawn(600);
    const top = (g: Element) =>
      Number(
        /translate\([^,]+,([^)]+)\)/.exec(g.getAttribute("transform")!)![1],
      );
    const cells = Array.from(chart.querySelectorAll("g.cell"));
    const named = cells.filter(
      (g) =>
        !g.classList.contains("leaf") &&
        g.querySelector("text")!.getAttribute("display") !== "none",
    );
    expect(named.length).toBeGreaterThan(0);
    // The strip: from the box's top to its children's. Its name starts
    // 3px down and is 1.2 times the name size tall.
    for (const g of named) {
      const strip =
        d3.min(
          cells.filter(
            (c) =>
              d3.select<Element, { parent: unknown }>(c).datum().parent ===
              d3.select(g).datum(),
          ),
          top,
        )! - top(g);
      expect(strip).toBeGreaterThanOrEqual(3 + (nameSize * 6) / 5);
    }
    chart.destroy();
  });

  test("a name that doesn't fit at the name size is written smaller, not below the smallest text size", () => {
    const chart = drawn(300);
    const smaller = [...shown(chart, true), ...shown(chart, false)].filter(
      (t) => (t as SVGElement).style.fontSize,
    );
    expect(smaller.length).toBeGreaterThan(0);
    for (const t of smaller)
      expect(
        parseFloat((t as SVGElement).style.fontSize),
      ).toBeGreaterThanOrEqual(minTextSize);
    chart.destroy();
  });
});
