import * as d3 from "d3";
import table from "@charts/records/table";
import type { Records } from "@charts/core/shapes";
import { hoverTexts } from "@charts/core/tooltip";
import { coinRecords, coinRecords2025 } from "../data/coins";
import { describeChartContract } from "./chartContract";
import { tableOptions } from "./options";
import { changedRecords, records } from "./records";

describeChartContract(
  "table",
  table,
  {
    data: records,
    changed: changedRecords,
    empty: { fields: [], rows: [] },
    marks: "rect.table-bar",
    html: true,
  },
  tableOptions,
);

const draw = (data: Records, options = tableOptions, width = 600) => {
  const chart = table({ width, height: 300, ...options });
  chart.update(data);
  return chart;
};
const names = (chart: Element) =>
  Array.from(chart.querySelectorAll("tbody th"), (th) => th.textContent);
const numbers = (chart: Element, row: number) =>
  Array.from(
    chart.querySelectorAll(`tbody tr:nth-child(${row}) .cell-value`),
    (el) => el.textContent,
  );

test("a row per record, sorted by the chosen field, a column per field", () => {
  const chart = draw(records);
  expect(names(chart)).toEqual(["Bob", "Ann", "Cy"]);
  expect(numbers(chart, 1)).toEqual(["180", "80", "40", "70"]);
  expect(chart.querySelectorAll("thead th")).toHaveLength(5);
  expect(chart.querySelector("thead th[aria-sort]")).toHaveTextContent(
    /↓\sHeightcm/,
  );
  chart.update(records, { ...tableOptions, sortBy: 3 });
  expect(names(chart)).toEqual(["Cy", "Ann", "Bob"]);
});

test("rows change places when the data does, and keep their elements", () => {
  const chart = draw(records);
  const bob = chart.querySelector("tbody tr");
  chart.update({
    ...records,
    rows: records.rows.map((r) =>
      r.label === "Cy" ? { ...r, values: [200, 1, 2, 3] } : r,
    ),
  });
  expect(names(chart)).toEqual(["Cy", "Bob", "Ann"]);
  expect(chart.querySelectorAll("tbody tr")[1]).toBe(bob);
});

test("the coins change places between the two dates", () => {
  const chart = draw(coinRecords2025);
  const before = names(chart);
  chart.update(coinRecords);
  expect(names(chart)).not.toEqual(before);
  expect([...names(chart)].sort()).toEqual([...before].sort());
});

test("rows slide and numbers roll to their new places and values", async () => {
  const chart = draw(records, { ...tableOptions, duration: 60 });
  document.body.append(chart);
  chart.update({
    ...records,
    rows: records.rows.map((r) =>
      r.label === "Cy" ? { ...r, values: [200, 70, 20, 90] } : r,
    ),
  });
  const cy = chart.querySelector<HTMLElement>("tbody tr")!;
  const height = parseFloat(cy.style.height);
  // Still shown last, two rows down, with its old number.
  expect(cy.style.getPropertyValue("--slide")).toBe(`${2 * height}px`);
  expect(numbers(chart, 1)[0]).toBe("160");
  await vi.waitFor(() => {
    expect(cy.style.getPropertyValue("--slide")).toBe("");
    expect(numbers(chart, 1)[0]).toBe("200");
  });
  chart.destroy();
  chart.remove();
});

test("resizing or destroying it part-way in a move leaves nothing running", () => {
  const chart = draw(records, { ...tableOptions, duration: 5000 });
  const move = (to: number) =>
    chart.update({
      ...records,
      rows: records.rows.map((r) =>
        r.label === "Cy" ? { ...r, values: [to, 70, 20, 90] } : r,
      ),
    });
  move(200);
  chart.resize!({ width: 500, height: 200 });
  expect(
    chart
      .querySelector<HTMLElement>("tbody tr")!
      .style.getPropertyValue("--slide"),
  ).toBe("");
  expect(numbers(chart, 1)[0]).toBe("200");
  move(100);
  chart.destroy();
  chart.querySelectorAll("*").forEach((el) => expect(d3.active(el)).toBeNull());
});

test("a bar's length is its share of the column, from zero", () => {
  const data: Records = {
    fields: [{ name: "Change", unit: "%" }],
    rows: [
      { label: "Up", values: [30] },
      { label: "Down", values: [-10] },
    ],
  };
  const [up, down] = Array.from(
    draw(data).querySelectorAll("rect.table-bar"),
    (el) => ({
      x: Number(el.getAttribute("x")),
      width: Number(el.getAttribute("width")),
      sign: el.getAttribute("data-sign"),
    }),
  );
  expect(up.width).toBeCloseTo(3 * down.width);
  expect(down.x + down.width).toBeCloseTo(up.x);
  expect([up.sign, down.sign]).toEqual(["above", "below"]);
});

test("each cell names its row and field, with the unit", () => {
  expect(hoverTexts(draw(records))[0]).toBe("Bob, Height: 180 cm");
});

test("it scrolls, and takes the focus for it, only when it lacks room", () => {
  const scroller = (width: number) =>
    draw(coinRecords, tableOptions, width).querySelector(".table-scroller");
  expect(scroller(900)).not.toHaveAttribute("tabindex");
  expect(scroller(240)).toHaveAttribute("tabindex", "0");
});

const heading = (chart: Element, f: number) =>
  chart.querySelectorAll("thead th")[f + 1];
const select = (chart: Element, f: number) =>
  heading(chart, f)
    .querySelector("button")!
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));

test("a heading sorts the rows by its column, and again the other way", () => {
  const chart = draw(records);
  select(chart, 3);
  expect(names(chart)).toEqual(["Cy", "Ann", "Bob"]);
  expect(heading(chart, 3)).toHaveAttribute("aria-sort", "descending");
  expect(heading(chart, 0)).not.toHaveAttribute("aria-sort");
  select(chart, 3);
  expect(names(chart)).toEqual(["Bob", "Ann", "Cy"]);
  expect(heading(chart, 3)).toHaveAttribute("aria-sort", "ascending");
  // New values keep the reader's order; other columns start afresh.
  chart.update(changedRecords, tableOptions);
  expect(heading(chart, 3)).toHaveAttribute("aria-sort", "ascending");
  chart.update(coinRecords);
  expect(heading(chart, 0)).toHaveAttribute("aria-sort", "descending");
  chart.destroy();
  const before = names(chart);
  select(chart, 1);
  expect(names(chart)).toEqual(before);
});

test("the names have a heading too, which counts the rows and sorts them", () => {
  const chart = draw(records);
  expect(heading(chart, -1)).toHaveTextContent("Name3");
  select(chart, -1);
  expect(names(chart)).toEqual(["Ann", "Bob", "Cy"]);
  expect(heading(chart, -1)).toHaveAttribute("aria-sort", "ascending");
});

test("a change has its sign, and says whether it is up or down", () => {
  const chart = draw({
    fields: [{ name: "Return", unit: "%", change: true }],
    rows: [3, 0, -2].map((v) => ({ label: `Coin ${v}`, values: [v] })),
  });
  const cells = Array.from(chart.querySelectorAll(".cell-value"));
  expect(cells.map((el) => el.textContent)).toEqual(["+3", "0", "-2"]);
  expect(cells.map((el) => el.getAttribute("data-change"))).toEqual([
    "up",
    null,
    "down",
  ]);
  expect(hoverTexts(chart)[0]).toBe("Coin 3, Return: +3%");
});

test("bars are drawn only when asked for", () => {
  const width = (bars: boolean) =>
    Number(
      draw(records, { ...tableOptions, bars })
        .querySelector("rect.table-bar")!
        .getAttribute("width"),
    );
  expect(width(true)).toBeGreaterThan(0);
  expect(width(false)).toBe(0);
});
