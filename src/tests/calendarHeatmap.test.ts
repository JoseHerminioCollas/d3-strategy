import calendarHeatmap from "@charts/dated/calendarHeatmap";
import { textWidthAt } from "@charts/core/labelParts";
import { describeChartContract } from "./chartContract";
import { testOptions } from "./options";

/** Values for consecutive days from Monday 1 January 2024. */
const days = (values: number[]) =>
  values.map((value, i) => ({ date: new Date(2024, 0, 1 + i), value }));

const week = days([1, 2, 3, 4, 5, 6, 7]);

describeChartContract(
  "calendarHeatmap",
  calendarHeatmap,
  {
    data: week,
    changed: week.map((d) => ({ ...d, value: 8 - d.value })),
    empty: [],
    marks: "rect.day",
  },
  testOptions,
);

const make = () =>
  calendarHeatmap({ width: 300, height: 300, ...testOptions, locale: "en-US" });

const translate = (el: Element) =>
  /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(el.getAttribute("transform")!)!
    .slice(1)
    .map(Number);

test("draws one cell per day, a column per week and a row per weekday", () => {
  const chart = make();
  // Mon 1 Jan to Sun 7 Jan: Monday to Saturday in the first week, Sunday
  // at the top of the second.
  chart.update(week);
  const cells = Array.from(chart.querySelectorAll("rect.day"), translate);
  expect(cells).toHaveLength(7);
  const [monday, tuesday] = cells;
  const sunday = cells[6];
  expect(tuesday[0]).toBe(monday[0]);
  expect(tuesday[1]).toBeGreaterThan(monday[1]);
  expect(sunday[0]).toBeGreaterThan(monday[0]);
  expect(sunday[1]).toBe(0);
});

test("gives each day a level from 1 to 5 by its value", () => {
  const chart = make();
  chart.update(days([0, 25, 50, 75, 100]));
  expect(
    Array.from(chart.querySelectorAll("rect.day"), (r) =>
      r.getAttribute("data-level"),
    ),
  ).toEqual(["1", "2", "3", "4", "5"]);
});

test("names each day and its value in hover text", () => {
  const chart = make();
  chart.update(days([1234.5]));
  expect(chart.querySelector("rect.day title")!.textContent).toBe(
    "Mon, Jan 1, 2024: 1,234.5",
  );
});

test("names each month above the week it starts in", () => {
  const chart = make();
  // 1 January to 29 February 2024.
  chart.update(days(Array.from({ length: 60 }, (_, i) => i)));
  expect(
    Array.from(
      chart.querySelectorAll("text.month-label"),
      (t) => t.textContent,
    ),
  ).toEqual(["Jan", "Feb"]);
});

test("keeps a day's node when its value changes", () => {
  const chart = make();
  chart.update(week);
  const wednesday = chart.querySelectorAll("rect.day")[2];
  chart.update([week[2]]);
  expect(chart.querySelector("rect.day")).toBe(wednesday);
});

test("names Monday, Wednesday and Friday beside their rows", () => {
  const chart = make();
  chart.update(week);
  const cells = Array.from(chart.querySelectorAll("rect.day"));
  const rowOf = (cell: Element) =>
    translate(cell)[1] + Number(cell.getAttribute("height")) / 2;
  const labels = Array.from(chart.querySelectorAll("text.weekday-label"));
  expect(labels.map((t) => t.textContent)).toEqual(["Mon", "Wed", "Fri"]);
  // Monday, Wednesday and Friday are the 1st, 3rd and 5th days of `week`.
  labels.forEach((label, i) =>
    expect(Number(label.getAttribute("y"))).toBeCloseTo(rowOf(cells[2 * i])),
  );
});

test("writes the weekday names in the locale's language", () => {
  const chart = calendarHeatmap({
    width: 300,
    height: 300,
    ...testOptions,
    locale: "de-DE",
  });
  chart.update(week);
  expect(
    Array.from(
      chart.querySelectorAll("text.weekday-label"),
      (t) => t.textContent,
    ),
  ).toEqual(["Mo", "Mi", "Fr"]);
});

test("a key under the last weeks gives the five levels, smallest to largest value", () => {
  const chart = make();
  chart.update(days([3, 1, 4, 1, 5, 9, 2, 6]));
  const key = chart.querySelector("g.level-key")!;
  expect(
    Array.from(key.querySelectorAll("rect"), (r) =>
      r.getAttribute("data-level"),
    ),
  ).toEqual(["1", "2", "3", "4", "5"]);
  expect(
    Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  ).toEqual(["1", "9"]);
  // Under the days, within the chart.
  const [, keyY] = translate(key);
  const lowest = Math.max(
    ...Array.from(
      chart.querySelectorAll("rect.day"),
      (r) => translate(r)[1] + Number(r.getAttribute("height")),
    ),
  );
  expect(keyY).toBeGreaterThan(lowest);
  chart.update([]);
  expect(key.getAttribute("display")).toBe("none");
});

describe("a year of days", () => {
  const year = days(Array.from({ length: 365 }, (_, i) => i));
  const draw = (width: number, height: number) => {
    const chart = calendarHeatmap({
      width,
      height,
      ...testOptions,
      margin: 10,
      locale: "en-US",
    });
    chart.update(year);
    return chart;
  };
  const texts = (chart: Element, selector: string) =>
    Array.from(chart.querySelectorAll<SVGTextElement>(selector), (t) => ({
      text: t.textContent!,
      x: Number(t.getAttribute("x")),
      y: Number(t.getAttribute("y")),
      size: parseFloat(t.style.fontSize),
    }));

  test("stays on one row where the names fit", () => {
    expect(texts(draw(600, 300), "text.weekday-label")).toHaveLength(3);
  });

  test.each([
    [240, 240],
    [360, 360],
    [600, 300],
  ])("names every month and weekday without touching at %d × %d", (w, h) => {
    const chart = draw(w, h);
    const months = texts(chart, "text.month-label");
    expect(months).toHaveLength(12);
    months.slice(1).forEach((m, i) => {
      const before = months[i];
      if (m.y === before.y)
        expect(m.x - before.x).toBeGreaterThanOrEqual(
          // Less a hair, for rounding.
          textWidthAt(before.text, before.size) + 4 - 1e-6,
        );
      else expect(m.y).toBeGreaterThan(before.y);
    });
    const rows = texts(chart, "text.weekday-label");
    rows
      .slice(1)
      .forEach((t, i) =>
        expect(t.y - rows[i].y).toBeGreaterThanOrEqual(t.size),
      );
  });

  test("folds onto more rows in a small square, all inside the chart", () => {
    const chart = draw(240, 240);
    expect(texts(chart, "text.weekday-label").length).toBeGreaterThan(3);
    const [left, top] = translate(chart.querySelector("svg > g")!);
    for (const cell of chart.querySelectorAll("rect.day")) {
      const [x, y] = translate(cell);
      const side = Number(cell.getAttribute("width"));
      expect(left + x + side).toBeLessThanOrEqual(240);
      expect(top + y + side).toBeLessThanOrEqual(240);
    }
  });

  test.each([240, 360, 600])(
    "keeps space after a part month the data starts in, at %d",
    (side) => {
      const chart = calendarHeatmap({
        width: side,
        height: side,
        ...testOptions,
        margin: 10,
        locale: "en-US",
      });
      // From Saturday 24 May, so June starts in the second week or after.
      chart.update(
        Array.from({ length: 365 }, (_, i) => ({
          date: new Date(2025, 4, 24 + i),
          value: i,
        })),
      );
      const months = texts(chart, "text.month-label");
      expect(months.length).toBeGreaterThanOrEqual(12);
      months.slice(1).forEach((m, i) => {
        const before = months[i];
        if (m.y === before.y)
          expect(m.x - before.x).toBeGreaterThan(
            textWidthAt(before.text, before.size) + 3.9,
          );
      });
    },
  );
});
