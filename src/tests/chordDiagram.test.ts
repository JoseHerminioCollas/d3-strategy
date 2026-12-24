import chordDiagram from "@charts/matrix/chordDiagram";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedTable, table } from "./points";

describeChartContract(
  "chordDiagram",
  chordDiagram,
  {
    data: table,
    changed: changedTable,
    empty: { names: [], values: [] },
    marks: "path.chord-arc",
  },
  testOptions,
);

const make = () => chordDiagram({ width: 300, height: 300, ...testOptions });

test("draws an arc per name, each in its own color, named outside the ring", () => {
  const chart = make();
  chart.update(table);
  const arcs = Array.from(chart.querySelectorAll("path.chord-arc"));
  expect(arcs).toHaveLength(3);
  expect(new Set(arcs.map((a) => a.getAttribute("data-color"))).size).toBe(3);
  expect(
    Array.from(chart.querySelectorAll("text.chord-name"), (t) => t.textContent),
  ).toEqual(["Ann", "Bob", "Cy"]);
  // What each gives the others, without what it keeps.
  expect(arcs[0].querySelector("title")!.textContent).toBe("Ann: 4 out");
});

test("draws a ribbon between each pair that gives, and none to itself", () => {
  const chart = make();
  chart.update(table);
  const titles = Array.from(
    chart.querySelectorAll("path.ribbon title"),
    (t) => t.textContent,
  );
  // Ann–Bob, Ann–Cy and Bob–Cy; Cy gives Bob nothing, but Bob gives Cy 4.
  expect(titles).toHaveLength(3);
  expect(titles).toContain("Bob → Cy: 4\nCy → Bob: 0");
  for (const t of titles) {
    const [a, b] = t!.split(" → ");
    expect(a).not.toBe(b.split(":")[0]);
  }
});

test("writes long names smaller, so the ring keeps its room", () => {
  const sizeAt = (names: string[], width: number) => {
    const chart = chordDiagram({
      width,
      height: width,
      ...testOptions,
      margin: 10,
    });
    chart.update({ ...table, names });
    const text = chart.querySelector<SVGTextElement>("text.chord-name")!;
    // The ring's outer radius: where an arc's path starts.
    const [, x, y] = /^M([-\d.e]+),([-\d.e]+)/.exec(
      chart.querySelector("path.chord-arc")!.getAttribute("d")!,
    )!;
    return {
      font: parseFloat(text.style.fontSize),
      ring: Math.hypot(Number(x), Number(y)),
    };
  };
  const long = ["BNB Smart Chain", "Ethereum", "Solana"];
  expect(sizeAt(table.names, 360).font).toBe(12);
  expect(sizeAt(long, 360).font).toBeLessThan(12);
  expect(sizeAt(long, 360).ring).toBeGreaterThan(70);
  const small = sizeAt(long, 240);
  expect(small.font).toBeGreaterThanOrEqual(7);
  expect(small.ring).toBeGreaterThan(30);
});

test("draws nothing for an empty table", () => {
  const chart = make();
  chart.update(table);
  chart.update({ names: [], values: [] });
  expect(chart.querySelectorAll("path")).toHaveLength(0);
});
