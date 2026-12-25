// src/charts/records/table.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { valueFormat } from "@charts/core/format";
import {
  lineHeight,
  nameSize,
  textWidthAt,
  tickSize,
  withUnit,
} from "@charts/core/labelParts";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import type { RecordField, RecordRow, Records } from "@charts/core/shapes";

type TableOptions = ChartOptions & {
  /**
   * The field the rows are sorted by at first, by its index, largest first.
   * The reader changes it with the headings.
   */
  sortBy: number;
  /** The heading over the names; the number of rows stands under it. */
  nameHeading: string;
  /** Whether a bar behind each value shows its size next to the others. */
  bars: boolean;
};

/** Space at either side of a cell's text and bar. */
const pad = 8;
/** Space over and under a heading. */
const headPad = 6;
/** The least and the most a row's height is, in px. */
const rowHeights = [28, 42] as const;
/** Between a bar and the edges of its cell. */
const barGap = 2;
/** Mark the heading the rows are sorted by; the space doesn't wrap. */
const sortMarks = { descending: "↓\u00a0", ascending: "↑\u00a0" };
/** Sorting by the names, where a field's index would be. */
const byName = -1;

const clamp = (value: number, [least, most]: readonly [number, number]) =>
  Math.min(most, Math.max(least, value));

/** The number of lines words take when they wrap at `width`. */
function lineCount(text: string, width: number) {
  let lines = 1;
  let line = "";
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && textWidthAt(longer, tickSize) > width) {
      lines += 1;
      line = word;
    } else line = longer;
  }
  return lines;
}

/** One cell: a row's value in a field. */
type Cell = { key: string; row: string; f: number; value: number };

/**
 * An HTML table that D3 builds and updates: a row per record and a column
 * per field. The headings sort the rows. When the data or the order
 * changes, rows slide to their new place and numbers roll to their new
 * values.
 *
 * The rows share the height, and the columns the width. Where there is too
 * little of either to read them, the table scrolls inside the chart, with
 * the headings and the names staying in view. Sizes are worked out from
 * the text, not measured (rule 10).
 */
const table: ChartFactory<Records, TableOptions> = ({
  width,
  height,
  ...initial
}) => {
  // Not role="img", which would hide the table from screen readers.
  const root = d3
    .create("div")
    .attr("class", "chart table-chart")
    .attr("role", "group");
  const scroller = root.append("div").attr("class", "table-scroller");
  const grid = scroller.append("table");
  const columns = grid.append("colgroup");
  const heads = grid.append("thead").append("tr");
  const body = grid.append("tbody");

  let size: ChartSize = { width, height };
  let opts: TableOptions = initial;
  let current: Records = { fields: [], rows: [] };
  let destroyed = false;
  let sort = { by: initial.sortBy, ascending: false };
  /** Where each row is shown, down from the first, also part-way in a move. */
  const placed = new Map<string, number>();
  /** The number each cell shows, also part-way in a roll. */
  const shown = new Map<string, number>();

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: TableOptions) {
    // The reader's own order stays until the option itself changes.
    if (options.sortBy !== opts.sortBy) resetSort(options.sortBy);
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function resetSort(by: number) {
    sort = { by, ascending: false };
  }

  /** Sorts by a field or the names, or turns the order round if it is so. */
  function sortBy(by: number) {
    if (destroyed) return;
    // Names start at A, numbers at the largest.
    sort = {
      by,
      ascending: sort.by === by ? !sort.ascending : by === byName,
    };
    render(current, true);
  }

  const direction = () => (sort.ascending ? "ascending" : "descending");

  /** A heading, marked when the rows are sorted by it. */
  const headText = (text: string, by: number) =>
    by === sort.by ? sortMarks[direction()] + text : text;

  /** Sets the widths of the columns; returns the fields', and a row's height. */
  function layout({ fields, rows }: Records) {
    const names =
      d3.max([
        textWidthAt(headText(opts.nameHeading, byName), tickSize),
        ...rows.map((r) => textWidthAt(r.label, nameSize)),
      ]) ?? 0;
    const needs = fields.map((field, f) => {
      const words = `${headText(field.name, f)} ${field.unit ?? ""}`.split(" ");
      const word = d3.max(words, (w) => textWidthAt(w, tickSize)) ?? 0;
      const number =
        d3.max(rows, (r) =>
          textWidthAt(numberText(r.values[f] ?? 0, field), nameSize),
        ) ?? 0;
      return Math.max(word, number) + 2 * pad;
    });
    const nameWidth = names + 2 * pad;
    const spare = Math.max(0, size.width - nameWidth - d3.sum(needs));
    const widths = needs.map((need) => need + spare / needs.length);
    const lines = d3.max(
      fields,
      (field, f) =>
        lineCount(headText(field.name, f), widths[f] - 2 * pad) +
        (field.unit ? lineCount(field.unit, widths[f] - 2 * pad) : 0),
    );
    const headHeight = (lines ?? 0) * lineHeight(tickSize) + 2 * headPad;
    const total = nameWidth + d3.sum(widths);
    const rowHeight = clamp(
      (size.height - headHeight) / Math.max(1, rows.length),
      rowHeights,
    );
    const filled = headHeight + rowHeight * rows.length;
    const scrolls = total > size.width + 0.5 || filled > size.height + 0.5;

    scroller
      .style("height", `${size.height}px`)
      // A Tab stop when there is something to scroll with the arrow keys.
      .attr("tabindex", scrolls ? 0 : null);
    grid.style("width", `${total}px`);
    columns
      .selectAll("col")
      .data([nameWidth, ...widths])
      .join("col")
      .style("width", (w) => `${w}px`);
    heads.style("height", `${headHeight}px`);
    return { widths, rowHeight };
  }

  /** A number as its cell shows it: a change has its sign, also a plus. */
  const numberText = (value: number, { change }: RecordField) =>
    (change && value > 0 ? "+" : "") + valueFormat(opts.locale)(value);

  function drawHeads({ fields, rows }: Records) {
    const count = valueFormat(opts.locale)(rows.length);
    const headings = [
      { by: byName, name: opts.nameHeading, unit: count },
      ...fields.map(({ name, unit }, f) => ({ by: f, name, unit })),
    ];
    const th = heads
      .selectAll<HTMLTableCellElement, (typeof headings)[number]>("th")
      .data(fields.length ? headings : [])
      .join((enter) => {
        const cell = enter.append("th").attr("scope", "col");
        const button = cell.append("button").attr("type", "button");
        button.append("span").attr("class", "field-name");
        button.append("span").attr("class", "field-unit");
        return cell;
      })
      .attr("aria-sort", ({ by }) => (by === sort.by ? direction() : null));
    th.select("button").on("click", (_, { by }) => sortBy(by));
    th.select(".field-name").text(({ by, name }) => headText(name, by));
    th.select(".field-unit").text(({ unit }) => unit ?? "");
  }

  function render(data: Records, animated: boolean) {
    // Other columns: back to the order the options give.
    const columnNames = (of: Records) => of.fields.map((f) => f.name).join("/");
    if (columnNames(data) !== columnNames(current)) resetSort(opts.sortBy);
    current = data;
    const { duration } = opts;
    const { fields } = data;
    const smooth = animated && duration > 0;
    const animate = animator(animated, duration);
    const { widths, rowHeight } = layout(data);
    drawHeads(data);

    const order =
      sort.by === byName
        ? (a: RecordRow, b: RecordRow) =>
            a.label.localeCompare(b.label, opts.locale)
        : (a: RecordRow, b: RecordRow) =>
            (a.values[sort.by] ?? 0) - (b.values[sort.by] ?? 0);
    const ranked = [...data.rows].sort((a, b) =>
      sort.ascending ? order(a, b) : order(b, a),
    );
    // Bars start at zero, which is inside the cell when a value is below it.
    const bars = fields.map((_, f) => {
      const values = ranked.map((r) => r.values[f] ?? 0);
      const [lo, hi] = d3.extent([0, ...values]) as [number, number];
      return d3
        .scaleLinear()
        .domain(lo === hi ? [0, 1] : [lo, hi])
        .range([barGap, widths[f] - barGap]);
    });

    const rows = body
      .selectAll<HTMLTableRowElement, RecordRow>("tr")
      .data(ranked, (r) => r.label)
      .join(
        (enter) => {
          const tr = enter.append("tr");
          tr.append("th").attr("scope", "row");
          return tr;
        },
        (rest) => rest,
        (exit) => exit.remove(),
      )
      // The rows are in this order in the page too, for screen readers.
      .order()
      .style("height", `${rowHeight}px`);
    rows.select("th").text((r) => r.label);
    rows.each(function (r, rank) {
      slide(this, r.label, rank * rowHeight, smooth);
    });

    const cells = rows
      .selectAll<HTMLTableCellElement, Cell>("td")
      .data((r) =>
        fields.map((_, f) => ({
          key: cellKey(r.label, f),
          row: r.label,
          f,
          value: r.values[f] ?? 0,
        })),
      )
      .join((enter) => {
        const td = enter.append("td");
        const svg = td.append("svg");
        svg.append("title");
        // The whole cell answers the pointer.
        svg.append("rect").attr("class", "cell-room");
        svg
          .append("rect")
          .attr("class", "table-bar")
          .attr("x", (c) => bars[c.f](0))
          .attr("width", 0)
          .call((bar) => fadeIn(bar, animated, duration));
        td.append("span").attr("class", "cell-value");
        return td;
      });

    // Forget what is no longer in the table.
    const names = new Set(ranked.map((r) => r.label));
    for (const name of placed.keys()) if (!names.has(name)) placed.delete(name);
    const keys = new Set(cells.data().map((c) => c.key));
    for (const key of shown.keys()) if (!keys.has(key)) shown.delete(key);

    cells
      .select<SVGSVGElement>("svg")
      .attr("width", (c) => widths[c.f])
      .attr("height", rowHeight);
    cells
      .select("title")
      .text(
        (c) =>
          `${c.row}, ${fields[c.f].name}: ${numberText(c.value, fields[c.f])}${withUnit(fields[c.f])}`,
      );
    cells
      .select("rect.cell-room")
      .attr("width", (c) => widths[c.f])
      .attr("height", rowHeight);
    animate(
      cells
        .select<SVGRectElement>("rect.table-bar")
        .attr("data-sign", (c) => (c.value < 0 ? "below" : "above"))
        .attr("y", barGap)
        .attr("height", rowHeight - 2 * barGap - 1),
    )
      .attr("x", (c) => Math.min(bars[c.f](0), bars[c.f](c.value)))
      .attr("width", (c) =>
        opts.bars ? Math.abs(bars[c.f](c.value) - bars[c.f](0)) : 0,
      );
    cells.select<HTMLSpanElement>(".cell-value").each(function (c) {
      roll(this, c, fields[c.f], smooth);
    });
  }

  const cellKey = (row: string, f: number) => `${f}/${row}`;

  /**
   * Moves a row to `to`, down from the first row, from where it is shown.
   * The row is already there in the page, so its cells are put back by the
   * difference (`--slide`, used in chart.css), which then goes to nothing.
   */
  function slide(
    el: HTMLTableRowElement,
    name: string,
    to: number,
    smooth: boolean,
  ) {
    const tr = d3.select(el).interrupt();
    const away = (placed.get(name) ?? to) - to;
    const put = (left: number) => {
      placed.set(name, to + left);
      tr.style("--slide", () => (left ? `${left}px` : null));
    };
    if (!smooth || !away) return put(0);
    put(away);
    tr.transition()
      .duration(opts.duration)
      .tween("slide", () => (t) => put(away * (1 - t)));
  }

  /** Rolls a cell's number from the one it shows to its value. */
  function roll(
    el: HTMLSpanElement,
    { key, value }: Cell,
    field: RecordField,
    smooth: boolean,
  ) {
    const span = d3.select(el).interrupt();
    const from = shown.get(key) ?? value;
    const put = (number: number) => {
      shown.set(key, number);
      span.text(numberText(number, field)).attr("data-change", () => {
        if (!field.change || !number) return null;
        return number > 0 ? "up" : "down";
      });
    };
    if (!smooth || from === value) return put(value);
    const between = d3.interpolateNumber(from, value);
    span
      .transition()
      .duration(opts.duration)
      .tween("roll", () => (t) => put(t < 1 ? between(t) : value));
  }

  function update(data: Records, options?: TableOptions) {
    if (destroyed) return;
    if (options) setOptions(options);
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout(current);
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default table;
