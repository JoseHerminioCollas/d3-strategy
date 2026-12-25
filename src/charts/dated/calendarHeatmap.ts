// src/charts/dated/calendarHeatmap.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { amountFormat, valueFormat } from "@charts/core/format";
import type { DatedValue } from "@charts/core/shapes";
import {
  drawLevelKey,
  levelCount,
  levelKeyRoom,
  levelKeyWidth,
  lineHeight,
  minTextSize,
  nameSize,
  textWidthAt,
} from "@charts/core/labelParts";
import {
  animator,
  fadeIn,
  fadeName,
  type AnySelection,
} from "@charts/core/motion";

/** Space between day cells, as a fraction of a cell. */
const cellGap = 0.1;

/** Room above the cells for month names, in the chart's units. */
const monthRoom = 14;

/** Room left of the cells for weekday names, in the chart's units. */
const weekdayRoom = 26;

/** The least space between two month names. */
const monthGap = 4;

/** Space between two rows of weeks, besides the room for month names. */
const foldGap = 4;

/** The most rows a long calendar is folded onto. */
const mostFolds = 12;

/**
 * The smallest cell whose names fit: every second weekday is named, so two
 * cells take a line of text. A month is over four cells wide, room enough
 * for its short name.
 */
const readableCell = lineHeight() / 2;

/** The rows that are named, by day of the week (0 is Sunday). */
const namedWeekdays = [1, 3, 5];

/** A Sunday, from which the weekday names are formatted. */
const aSunday = new Date(2024, 0, 7);

const keyOf = (d: DatedValue) => d.date.getTime();

/**
 * One square per day, a column per week (Sunday at the top) and a row per
 * weekday, colored by the day's value. The colors come from CSS by the
 * level, 1 to levelCount, that the chart puts in `data-level` (rule 9).
 * Each month's name is written above the week it starts in, and Monday,
 * Wednesday and Friday are named beside their rows, in the locale's
 * language. A calendar too long for its names to fit is folded onto more
 * rows of weeks, as few as make them fit. A key under the last weeks gives the five levels between the
 * smallest and largest values. Each day has its date and value as hover
 * text.
 */
const calendarHeatmap: ChartFactory<DatedValue[]> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const days = plot.append("g").attr("class", "days");
  const months = plot.append("g").attr("class", "months");
  const weekdays = plot.append("g").attr("class", "weekdays");
  const key = plot.append("g");

  const level = d3.scaleQuantize<number>().range(d3.range(1, levelCount + 1));

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: DatedValue[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
  }

  function render(data: DatedValue[], animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const animate = animator(animated, duration);
    // New marks, all of them on load, fade in (motion.ts).
    const fade = (s: AnySelection) => fadeIn(s, animated, duration);

    const sorted = d3.sort(data, keyOf);
    const first = sorted[0]?.date ?? new Date(0);
    const last = sorted[sorted.length - 1]?.date ?? first;
    const firstWeek = d3.timeWeek.floor(first);
    const weeks = d3.timeWeek.count(firstWeek, last) + 1;

    // The largest square cell that fits the weeks on this many rows.
    const cellAt = (folds: number) =>
      Math.max(
        0,
        Math.min(
          (size.width - 2 * margin - weekdayRoom) / Math.ceil(weeks / folds),
          (size.height -
            2 * margin -
            levelKeyRoom -
            folds * monthRoom -
            (folds - 1) * foldGap) /
            (7 * folds),
        ),
      );
    // The fewest rows with readable names, else those with the largest cell.
    const choices = d3.range(1, Math.min(mostFolds, weeks) + 1);
    const folds =
      choices.find((n) => cellAt(n) >= readableCell) ??
      choices[d3.maxIndex(choices, cellAt)];
    const cell = cellAt(folds);
    const perRow = Math.ceil(weeks / folds);
    const rowStep = 7 * cell + monthRoom + foldGap;
    const bottom = (folds - 1) * rowStep + 7 * cell;
    const side = cell * (1 - cellGap);
    // The calendar is centred in the space left.
    plot.attr(
      "transform",
      `translate(${(size.width - perRow * cell + weekdayRoom) / 2},${
        (size.height - bottom + monthRoom - levelKeyRoom) / 2
      })`,
    );
    const week = (date: Date) => d3.timeWeek.count(firstWeek, date);
    const xOf = (date: Date) => (week(date) % perRow) * cell;
    const topOf = (date: Date) => Math.floor(week(date) / perRow) * rowStep;
    const place = (d: DatedValue) =>
      `translate(${xOf(d.date)},${topOf(d.date) + d.date.getDay() * cell})`;

    const [lo = 0, hi = 1] = d3.extent(sorted, (d) => d.value);
    level.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]);

    const dayName = new Intl.DateTimeFormat(opts.locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const format = valueFormat(opts.locale);
    const amount = amountFormat(opts);

    // The key, its right end under the last column, or from the
    // weekday names if the calendar is narrower than the key.
    const ends: [string, string] = [format(lo), amount(hi)];
    const keyAt = () =>
      `translate(${Math.max(
        -weekdayRoom,
        (perRow - 1) * cell + side - levelKeyWidth(ends),
      )},${bottom + levelKeyRoom / 2})`;
    drawLevelKey(key, ends);
    key.attr("display", sorted.length ? null : "none");
    // Drawn first in place, fading in with the days; then it moves.
    if (key.attr("transform") === null) key.attr("transform", keyAt).call(fade);
    else animate(key).attr("transform", keyAt);

    // Keyed by date, so a day keeps its node when its value changes.
    const cells = days
      .selectAll<SVGRectElement, DatedValue>("rect")
      .data(sorted, keyOf)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "day")
          .attr("transform", place)
          .call((r) => r.append("title"))
          .call(fade),
      )
      .attr("data-level", (d) => level(d.value));
    cells
      .select("title")
      .text((d) => `${dayName.format(d.date)}: ${amount(d.value)}`);
    animate(cells)
      .attr("transform", place)
      .attr("width", side)
      .attr("height", side);

    // A month's name goes above the week that has its first day; the month
    // the data starts in is named above the first week.
    const monthName = new Intl.DateTimeFormat(opts.locale, { month: "short" });
    const starts = sorted.length
      ? d3.timeMonth
          .range(d3.timeMonth.ceil(first), d3.timeDay.offset(last, 1))
          .filter((m) => +m !== +first)
      : [];
    // Names shrink with cells too small for them, as in a calendar of many
    // years.
    const fontSize = Math.max(
      minTextSize,
      Math.min(nameSize, (nameSize * cell) / readableCell),
    );
    const widthOf = (m: Date) => textWidthAt(monthName.format(m), fontSize);
    // Its width and the space after it.
    const roomOf = (m: Date) => widthOf(m) + monthGap;
    // The month the data starts in is named only if it has room before the
    // next month's name.
    if (
      sorted.length &&
      (!starts.length ||
        (week(starts[0]) >= 2 && week(starts[0]) * cell >= roomOf(first)))
    )
      starts.unshift(first);
    // A name starts at its week, or earlier to end inside its row and
    // before the next name. Where a row has no room for all its names, one
    // that would touch the name before it is left out.
    const nameX = new Map<Date, number>();
    for (const row of d3.group(starts, topOf).values()) {
      const rowEnd = perRow * cell;
      const moved: number[] = [];
      for (let i = row.length - 1; i >= 0; i--)
        moved[i] = Math.min(
          xOf(row[i]),
          i === row.length - 1
            ? rowEnd - widthOf(row[i])
            : moved[i + 1] - roomOf(row[i]),
        );
      const xs =
        moved[0] >= 0
          ? moved
          : row.map((m) => Math.min(xOf(m), rowEnd - widthOf(m)));
      row.forEach((m, i) => nameX.set(m, Math.max(0, xs[i])));
    }
    const monthX = (m: Date) => nameX.get(m)!;
    const named: Date[] = [];
    for (const m of starts) {
      const before = named[named.length - 1];
      if (
        !before ||
        topOf(before) !== topOf(m) ||
        // Less a hair, for rounding.
        monthX(before) + roomOf(before) - 1e-6 <= monthX(m)
      )
        named.push(m);
    }
    const names = months
      .selectAll<SVGTextElement, Date>("text")
      .data(named, (m) => `${m.getFullYear()}-${m.getMonth()}`)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "month-label")
          .attr("dy", "-0.4em")
          .attr("x", monthX)
          .attr("y", topOf),
      )
      .style("font-size", `${fontSize}px`)
      .text((m) => monthName.format(m));
    animate(names).attr("x", monthX).attr("y", topOf);

    // Weekday names beside their rows, only when there are days to name.
    const weekdayName = new Intl.DateTimeFormat(opts.locale, {
      weekday: "short",
    });
    const weekdayRows = d3
      .range(sorted.length ? folds : 0)
      .flatMap((fold) => namedWeekdays.map((day) => ({ fold, day })));
    const rowY = ({ fold, day }: { fold: number; day: number }) =>
      fold * rowStep + day * cell + side / 2;
    const rows = weekdays
      .selectAll<SVGTextElement, (typeof weekdayRows)[number]>("text")
      .data(weekdayRows)
      .join((enter) =>
        enter
          .append("text")
          .attr("class", "weekday-label")
          .attr("text-anchor", "end")
          .attr("dy", "0.35em")
          .attr("x", -4)
          .attr("y", rowY),
      )
      .style("font-size", `${fontSize}px`)
      .text(({ day }) => weekdayName.format(d3.timeDay.offset(aSunday, day)));
    animate(rows).attr("y", rowY);
  }

  function update(data: DatedValue[], options?: ChartOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      layout();
    }
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt().interrupt(fadeName);
    layout();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default calendarHeatmap;
