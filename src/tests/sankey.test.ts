import sankey from "@charts/flows/sankey";
import { describeChartContract } from "./chartContract";
import { changedFlows, flows } from "./flows";
import { testOptions } from "./options";

describeChartContract(
  "sankey",
  sankey,
  {
    data: flows,
    changed: changedFlows,
    empty: { nodes: [], links: [] },
    marks: "path.flow-link",
  },
  testOptions,
);

const make = () => sankey({ width: 400, height: 300, ...testOptions });

const titles = (chart: Element, selector: string) =>
  Array.from(chart.querySelectorAll(`${selector} title`), (t) => t.textContent);

const nodeOf = (chart: Element, id: string) =>
  Array.from(chart.querySelectorAll("rect.flow-node")).find((r) =>
    r.querySelector("title")!.textContent!.startsWith(`${id}:`),
  )!;

const box = (rect: Element) => {
  const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(rect.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  return { x, y, height: Number(rect.getAttribute("height")) };
};

test("draws a band per flow and a bar per node, with hover text", () => {
  const chart = make();
  chart.update(flows);
  expect(chart.querySelectorAll("path.flow-link")).toHaveLength(4);
  expect(chart.querySelectorAll("rect.flow-node")).toHaveLength(5);
  expect(titles(chart, "path.flow-link")).toContain("Pay → Rent: 40 k$");
  expect(titles(chart, "rect.flow-node")).toContain("Food: 25 k$");
});

test("puts sources left and uses right, bars as tall as their flow", () => {
  const chart = make();
  chart.update(flows);
  const pay = box(nodeOf(chart, "Pay"));
  const gifts = box(nodeOf(chart, "Gifts"));
  const rent = box(nodeOf(chart, "Rent"));
  expect(pay.x).toBe(testOptions.margin);
  expect(rent.x).toBeGreaterThan(pay.x);
  // Pay carries 60, Gifts 20: three times as tall.
  expect(pay.height / gifts.height).toBeCloseTo(3, 1);
  // The data's order is kept in each column.
  expect(pay.y).toBeLessThan(gifts.y);
});

test("colors each source and its bands; the uses stay plain", () => {
  const chart = make();
  chart.update(flows);
  expect(nodeOf(chart, "Pay").getAttribute("data-series")).toBe("1");
  expect(nodeOf(chart, "Gifts").getAttribute("data-series")).toBe("2");
  expect(nodeOf(chart, "Food").hasAttribute("data-series")).toBe(false);
  const bands = Array.from(chart.querySelectorAll("path.flow-link"));
  const giftBands = bands.filter((b) =>
    b.querySelector("title")!.textContent!.startsWith("Gifts"),
  );
  expect(giftBands.map((b) => b.getAttribute("data-series"))).toEqual([
    "2",
    "2",
  ]);
});

test("names each node with its total, sources left of center", () => {
  const chart = make();
  chart.update(flows);
  const names = Array.from(chart.querySelectorAll("text.flow-name"));
  expect(names.map((t) => t.textContent)).toEqual(
    expect.arrayContaining(["Pay 60", "Gifts 20", "Food 25", "Savings 15"]),
  );
  const anchor = (text: string) =>
    names.find((t) => t.textContent === text)!.getAttribute("text-anchor");
  expect(anchor("Pay 60")).toBe("start");
  expect(anchor("Savings 15")).toBe("end");
});

test("moves the bars when the amounts change", () => {
  const chart = make();
  chart.update(flows);
  const before = box(nodeOf(chart, "Savings")).height;
  chart.update(changedFlows);
  expect(box(nodeOf(chart, "Savings")).height).toBeLessThan(before);
  expect(titles(chart, "path.flow-link")).toContain("Gifts → Savings: 5 k$");
});

test("writes names smaller where the two columns would meet", () => {
  const sizeAt = (width: number) => {
    const chart = sankey({
      width,
      height: 240,
      ...testOptions,
      margin: 10,
    });
    chart.update({
      nodes: [{ id: "From BNB Smart Chain" }, { id: "To Arbitrum" }],
      links: [
        { source: "From BNB Smart Chain", target: "To Arbitrum", value: 227 },
      ],
    });
    const name = chart.querySelector<SVGTextElement>("text.flow-name")!;
    return parseFloat(name.style.fontSize);
  };
  expect(sizeAt(600)).toBe(12);
  expect(sizeAt(240)).toBeLessThan(12);
  expect(sizeAt(240)).toBeGreaterThanOrEqual(7);
});
