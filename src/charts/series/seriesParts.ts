// src/charts/series/seriesParts.ts
// Pieces the series charts share: the x scale for lines and for bars.
import * as d3 from "d3";
import { dateFormat } from "@charts/core/format";
import type { Series } from "@charts/core/shapes";
import {
  dateTickSpacing,
  textWidthAt,
  tickCount,
  tickSize,
} from "@charts/core/labelParts";

/** Whether the series are over dates rather than categories. */
export const isDated = (data: Series) => data.x[0] instanceof Date;

/** Each x as text: dates formatted for the locale, categories as given. */
export function xLabels(data: Series, locale?: string): string[] {
  if (!isDated(data)) return data.x as string[];
  const format = dateFormat(locale);
  return (data.x as Date[]).map((d) => format(d));
}

/** The least space between two category labels on the x axis. */
const labelGap = 4;

/** Write every k-th of these labels, k as small as lets the longest fit. */
const every = (labels: string[], step: number) => {
  const widest = d3.max(labels, (l) => textWidthAt(l, tickSize)) ?? 0;
  return Math.max(1, Math.ceil((widest + labelGap) / (step || 1)));
};

/** An x position for each x, and the axis that labels them. */
export type SeriesX = {
  at: (i: number) => number;
  axis: d3.Axis<d3.NumberValue> | d3.Axis<string>;
};

/**
 * The x of a line or area: dates on a time scale, with about one label per
 * dateTickSpacing pixels, and fewer if they would touch; categories at even steps, every k-th one labelled.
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
    const ticks = tickCount(x1 - x0, dateTickSpacing);
    const format = dateFormat(locale);
    // D3 may give more ticks than asked for.
    const shown = time.ticks(ticks);
    const k = every(shown.map(format), (x1 - x0) / shown.length);
    return {
      at: (i) => time(dates[i]),
      axis: d3
        .axisBottom(time)
        .tickValues(shown.filter((_, i) => i % k === 0))
        .tickFormat(format),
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
