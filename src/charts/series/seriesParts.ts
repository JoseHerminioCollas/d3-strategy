// src/charts/series/seriesParts.ts
// Pieces the series charts share: a series' color, the x scale for lines
// and for bars, a key of the series' names, and names moved apart.
import * as d3 from "d3";
import { dateFormat } from "@charts/format";
import type { Series } from "@charts/shapes";
import { textWidth } from "@charts/labelParts";

/** The number of series colors in the CSS palette (`--chart-series-1..8`). */
export const seriesColors = 8;

/** The palette index (`data-series`) of the series at position `i`. */
export const seriesColor = (i: number) => (i % seriesColors) + 1;

/** Whether the series are over dates rather than categories. */
export const isDated = (data: Series) => data.x[0] instanceof Date;

/** Each x as text: dates formatted for the locale, categories as given. */
export function xLabels(data: Series, locale?: string): string[] {
  if (!isDated(data)) return data.x as string[];
  const format = dateFormat(locale);
  return (data.x as Date[]).map((d) => format(d));
}

/** The least room, in pixels, for one date label on the x axis. */
const tickSpacing = 70;

/** The least space between two category labels on the x axis. */
const labelGap = 4;

/** Write every k-th of these labels, k as small as lets the longest fit. */
const every = (labels: string[], step: number) => {
  const widest = d3.max(labels, (l) => textWidth(l)) ?? 0;
  return Math.max(1, Math.ceil((widest + labelGap) / (step || 1)));
};

/** An x position for each x, and the axis that labels them. */
export type SeriesX = {
  at: (i: number) => number;
  axis: d3.Axis<d3.NumberValue> | d3.Axis<string>;
};

/**
 * The x of a line or area: dates on a time scale, with about one label per
 * tickSpacing pixels; categories at even steps, every k-th one labelled.
 */
export function lineX(
  data: Series,
  [x0, x1]: [number, number],
  locale?: string,
): SeriesX {
  if (isDated(data)) {
    const dates = data.x as Date[];
    const [start, end] = d3.extent(dates);
    const time = d3
      .scaleTime()
      .domain(start && end ? [start, end] : [new Date(0), new Date(1)])
      .range([x0, x1]);
    const ticks = Math.max(2, Math.floor((x1 - x0) / tickSpacing));
    return {
      at: (i) => time(dates[i]),
      axis: d3.axisBottom(time).ticks(ticks).tickFormat(dateFormat(locale)),
    };
  }
  const labels = data.x as string[];
  const point = d3
    .scalePoint<string>()
    .domain(labels)
    .range([x0, x1])
    .padding(0.3);
  const k = every(labels, point.step());
  return {
    at: (i) => point(labels[i])!,
    axis: d3
      .axisBottom(point)
      .tickSizeOuter(0)
      .tickValues(labels.filter((_, i) => i % k === 0)),
  };
}

/**
 * The x of bars: a band per x, keyed by position so equal labels can't
 * clash, labelled with the x's text, every k-th one if they would touch.
 */
export function bandX(
  data: Series,
  [x0, x1]: [number, number],
  locale?: string,
) {
  const labels = xLabels(data, locale);
  const band = d3
    .scaleBand<string>()
    .domain(labels.map((_, i) => String(i)))
    .range([x0, x1])
    .padding(0.2);
  const k = every(labels, band.step());
  const axis = d3
    .axisBottom(band)
    .tickSizeOuter(0)
    .tickValues(band.domain().filter((_, i) => i % k === 0))
    .tickFormat((i) => labels[+i]);
  return { band, axis, labels };
}

/**
 * Moves the items' y apart, in place, so that no two are closer than
 * `step`, and all stay between `top` and `bottom`: sorted, pushed down,
 * then pulled back up from the bottom.
 */
export function spreadApart<T extends { y: number }>(
  items: T[],
  top: number,
  bottom: number,
  step: number,
): T[] {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) {
    items[i].y = Math.max(items[i].y, items[i - 1].y + step);
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const limit = i === items.length - 1 ? bottom : items[i + 1].y - step;
    items[i].y = Math.max(top, Math.min(items[i].y, limit));
  }
  return items;
}

/** The side of a key's color square. */
const swatch = 10;
/** Space after a square, and between two entries. */
const swatchGap = 4;
const entryGap = 12;
/** The height of a line of the key. */
export const keyLine = 14;

type KeyEntry = { name: string; color: number; x: number; y: number };

/**
 * A key above the plot: a color square and the name of each series, left
 * to right, starting a new line where the next would not fit between x0
 * and x1. Returns the key's height. `enter` is called on new entries, to
 * fade them in.
 */
export function drawKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  data: Series,
  [x0, x1]: [number, number],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  enter: (s: d3.Selection<SVGGElement, KeyEntry, any, any>) => void,
): number {
  const entries: KeyEntry[] = [];
  let x = x0;
  let line = 0;
  data.series.forEach((s, i) => {
    const w = swatch + swatchGap + textWidth(s.name);
    if (x > x0 && x + w > x1) {
      x = x0;
      line += 1;
    }
    entries.push({ name: s.name, color: seriesColor(i), x, y: line * keyLine });
    x += w + entryGap;
  });
  g.selectAll<SVGGElement, KeyEntry>("g.key-entry")
    .data(entries, (e) => e.name)
    .join((e) => {
      const entry = e.append("g").attr("class", "key-entry");
      entry
        .append("rect")
        .attr("width", swatch)
        .attr("height", swatch)
        .attr("y", -swatch / 2);
      entry
        .append("text")
        .attr("x", swatch + swatchGap)
        .attr("dy", "0.35em");
      entry.call(enter);
      return entry;
    })
    .attr("data-series", (e) => e.color)
    .attr("transform", (e) => `translate(${e.x},${e.y})`)
    .select("text")
    .text((e) => e.name);
  return entries.length ? (line + 1) * keyLine : 0;
}
