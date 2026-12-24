import parallelCoordinates from "@charts/records/parallelCoordinates";
import { minTextSize, nameSize, textWidthAt } from "@charts/core/labelParts";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";
import { changedRecords, records } from "./records";

describeChartContract(
  "parallelCoordinates",
  parallelCoordinates,
  {
    data: records,
    changed: changedRecords,
    empty: { fields: [], rows: [] },
    marks: "path.pc-line",
  },
  testOptions,
);

const make = (width = 400, height = 300) =>
  parallelCoordinates({ width, height, ...testOptions });

/** The points of a line's path, as [x, y] pairs. */
const pointsOf = (chart: Element, label: string) => {
  const path = Array.from(chart.querySelectorAll("path.pc-line")).find((p) =>
    p.querySelector("title")!.textContent!.startsWith(label),
  )!;
  return Array.from(
    path.getAttribute("d")!.matchAll(/[ML]([-\d.e]+),([-\d.e]+)/g),
    (m) => [Number(m[1]), Number(m[2])],
  );
};

test("draws an axis per field, in field order, titled with name and unit", () => {
  const chart = make();
  chart.update(records);
  const titles = Array.from(
    chart.querySelectorAll("g.pc-axis text.axis-title"),
    (t) => Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
  );
  expect(titles).toEqual([
    ["Height", "cm"],
    ["Weight", "kg"],
    ["Age"],
    ["Fit", "%"],
  ]);
  const xs = Array.from(chart.querySelectorAll("g.pc-axis"), (g) =>
    Number(/translate\(([-\d.e]+)/.exec(g.getAttribute("transform")!)![1]),
  );
  expect(xs[0]).toBeLessThan(xs[1]);
  expect(xs[1]).toBeLessThan(xs[2]);
  expect(xs[2]).toBeLessThan(xs[3]);
});

test("draws a line per row through its value on each axis", () => {
  const chart = make();
  chart.update(records);
  expect(chart.querySelectorAll("path.pc-line")).toHaveLength(3);
  const bob = pointsOf(chart, "Bob");
  const cy = pointsOf(chart, "Cy");
  expect(bob).toHaveLength(4);
  // Bob is tallest and oldest, so higher on those axes (smaller y).
  expect(bob[0][1]).toBeLessThan(cy[0][1]);
  expect(bob[2][1]).toBeLessThan(cy[2][1]);
  // Cy is heavier than Ann.
  expect(cy[1][1]).toBeLessThan(pointsOf(chart, "Ann")[1][1]);
});

test("gives each line its row's values as hover text and its own color", () => {
  const chart = make();
  chart.update(records);
  const lines = Array.from(chart.querySelectorAll("path.pc-line"));
  expect(lines[0].querySelector("title")!.textContent).toBe(
    "Ann\nHeight: 170 cm\nWeight: 60 kg\nAge: 30\nFit: 80%",
  );
  expect(new Set(lines.map((l) => l.getAttribute("data-series"))).size).toBe(3);
});

test("names the rows at the right, apart, and leaves names out when narrow", () => {
  const chart = make();
  chart.update(records);
  const names = Array.from(chart.querySelectorAll("text.series-name"));
  expect(names.map((n) => n.textContent).sort()).toEqual(["Ann", "Bob", "Cy"]);
  const ys = names
    .map((n) => Number(n.getAttribute("y")))
    .sort((a, b) => a - b);
  for (let i = 1; i < ys.length; i++) {
    expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(11);
  }
  const narrow = make(120);
  narrow.update(records);
  expect(narrow.querySelectorAll("text.series-name")).toHaveLength(0);
});

test("writes only the ends of each axis when the axes are close", () => {
  const ticksOf = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return chart.querySelectorAll("g.pc-axis")[0].querySelectorAll(".tick")
      .length;
  };
  expect(ticksOf(400)).toBeGreaterThan(2);
  expect(ticksOf(110)).toBe(2);
});

test("puts titles on more rows when they are wider than the axes' spacing", () => {
  const rowsOf = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return new Set(
      Array.from(chart.querySelectorAll("text.axis-title"), (t) =>
        t.getAttribute("y"),
      ),
    ).size;
  };
  expect(rowsOf(400)).toBe(1);
  expect(rowsOf(110)).toBeGreaterThan(1);
});

test("shortens the titles, units first, when in full they need more than 2 rows", () => {
  const titlesAt = (width: number) => {
    const chart = make(width);
    chart.update(records);
    return Array.from(chart.querySelectorAll("text.axis-title"), (t) =>
      Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
    );
  };
  const full = records.fields.map((f) =>
    f.unit ? [f.name, f.unit] : [f.name],
  );
  expect(titlesAt(600)).toEqual(full);
  const narrow = titlesAt(120).flat();
  for (const f of records.fields)
    if (f.unit) expect(narrow).not.toContain(f.unit);
});

test("writes the names smaller, inside the chart, when it is small", () => {
  const chart = make(240, 240);
  const long = {
    ...records,
    rows: records.rows.map((r) => ({ ...r, label: `${r.label} of Somewhere` })),
  };
  chart.update(long);
  const names = Array.from(
    chart.querySelectorAll<SVGTextElement>("text.series-name"),
  );
  expect(names).toHaveLength(3);
  for (const n of names) {
    const size = parseFloat(n.style.fontSize);
    expect(size).toBeGreaterThanOrEqual(minTextSize);
    expect(size).toBeLessThan(nameSize);
    expect(
      Number(n.getAttribute("x")) + textWidthAt(n.textContent!, size),
    ).toBeLessThanOrEqual(240);
  }
});

test("writes the axes' numbers short and small when the axes are close", () => {
  const large = {
    ...records,
    rows: records.rows.map((r) => ({
      ...r,
      values: r.values.map((v) => v * 100),
    })),
  };
  const ticksAt = (width: number) => {
    const chart = parallelCoordinates({
      width,
      height: 300,
      ...testOptions,
      locale: "en-US",
    });
    chart.update(large);
    return Array.from(
      chart.querySelectorAll<SVGTextElement>("g.pc-axis .tick text"),
    );
  };
  for (const t of ticksAt(140)) {
    expect(t.textContent).toMatch(/^[\d.]+K$/);
    expect(parseFloat(t.style.fontSize)).toBe(minTextSize);
  }
  // With a little more room, short is enough.
  const medium = parallelCoordinates({
    width: 220,
    height: 300,
    ...testOptions,
    locale: "en-US",
  });
  medium.update({
    ...large,
    rows: large.rows.map((r) => ({ ...r, label: "" })),
  });
  for (const t of medium.querySelectorAll<SVGTextElement>(".tick text"))
    expect(t.style.fontSize).toBe("");
  expect(ticksAt(600).some((t) => t.textContent!.includes(","))).toBe(true);
  expect(ticksAt(600)[0].style.fontSize).toBe("");
});

describe("a line from each axis up to its title", () => {
  const six = {
    fields: [
      "Income",
      "Life expectancy",
      "Age",
      "Urban",
      "CO2",
      "Population",
    ].map((name) => ({ name, unit: "%" })),
    rows: records.rows.map((r) => ({ ...r, values: [1, 2, 3, 4, 5, 6] })),
  };

  test("is not drawn when the titles fit on one row", () => {
    const chart = make(900);
    chart.update(records);
    for (const l of chart.querySelectorAll("line.pc-leader"))
      expect(l.getAttribute("display")).toBe("none");
  });

  test.each([240, 360])("crosses no other title, at %d", (side) => {
    const chart = make(side, side);
    chart.update(six);
    const flags = Array.from(chart.querySelectorAll("g.pc-axis"), (g) => {
      const x = Number(
        /translate\(([-\d.e]+)/.exec(g.getAttribute("transform")!)![1],
      );
      const line = g.querySelector("line.pc-leader")!;
      const text = g.querySelector("text.axis-title")!;
      const lines = Array.from(
        text.querySelectorAll("tspan"),
        (t) => t.textContent!,
      );
      expect(line.getAttribute("display")).toBeNull();
      expect(text.getAttribute("text-anchor")).toBe("start");
      const y = Number(text.getAttribute("y"));
      return {
        x,
        lineTop: Number(line.getAttribute("y2")),
        left: x + Number(text.querySelector("tspan")!.getAttribute("x")),
        right: x + 4 + Math.max(...lines.map((l) => textWidthAt(l, nameSize))),
        bottom: y + lines.length * nameSize,
      };
    });
    flags.forEach((a, i) => {
      expect(a.left).toBeGreaterThan(a.x);
      expect(a.right).toBeLessThanOrEqual(side);
      flags.forEach((b, j) => {
        if (i !== j && a.x > b.x && a.x < b.right)
          expect(a.lineTop).toBeGreaterThanOrEqual(b.bottom);
      });
    });
  });
});

test.each([240, 600])("writes zero with no minus sign, at %d", (width) => {
  const chart = make(width, 300);
  chart.update({
    ...records,
    rows: records.rows.map((r, i) => ({
      ...r,
      values: [-2 - 24 * i, 5000 * i, 1, 2],
    })),
  });
  const ticks = Array.from(
    chart.querySelectorAll("g.pc-axis .tick text"),
    (t) => t.textContent!,
  );
  expect(ticks).toContain("0");
  for (const t of ticks) expect(t).not.toMatch(/^[-\u2212]0$/);
});
