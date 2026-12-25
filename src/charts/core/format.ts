// src/charts/core/format.ts
import * as d3 from "d3";
import type { ChartOptions } from "./contract";
import {
  dateTickSpacing,
  textWidthAt,
  tickCount,
  tickSize,
  withUnit,
  yTickSpacing,
} from "./labelParts";

/** Space between a value axis and its numbers: the tick and a gap. */
const tickRoom = 10;

/**
 * Tick labels for a linear (or radial) scale in the given locale (the browser's when
 * left out). Like D3's own tick format, every label shows the decimals the
 * tick step needs, so 0.5 steps read "0.0, 0.5, 1.0"; Intl.NumberFormat
 * supplies the locale's digits and separators. Give the axis's tick
 * `count`, when it asks for one, so the decimals match its step.
 */
export function numberFormat(
  scale: Pick<d3.ScaleLinear<number, number>, "ticks">,
  locale?: string,
  count?: number,
) {
  const [a = 0, b = a + 1] = scale.ticks(count);
  const digits = d3.precisionFixed(Math.abs(b - a) || 1);
  const format = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  // A scale's end can be -0, which would be written "-0".
  return (value: d3.NumberValue) => format.format(+value || 0);
}

/**
 * How far from the left a value axis goes: at `margin`, or further in when
 * its numbers need more room. Call it once the scale has its domain and
 * range.
 */
export function valueAxisLeft(
  y: d3.ScaleLinear<number, number>,
  margin: number,
  locale?: string,
) {
  const count = tickCount(y, yTickSpacing);
  const format = numberFormat(y, locale, count);
  const widest = d3.max(y.ticks(count), (t) =>
    textWidthAt(format(t), tickSize),
  );
  return Math.max(margin, (widest ?? 0) + tickRoom);
}

/** Labels for single values, such as a bar's value: up to one decimal. */
export function valueFormat(locale?: string) {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (value: number) => format.format(value);
}

type AmountOptions = Pick<ChartOptions, "locale" | "unit">;

/** A value with its unit, for hover text: "1,535 billion US$". */
export function amountFormat({ locale, unit }: AmountOptions) {
  const format = valueFormat(locale);
  const after = withUnit({ unit });
  return (value: number) => `${format(value)}${after}`;
}

/** Dates in full, in the given locale: "May 23, 2026". */
export function dateFormat(locale?: string) {
  const format = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  return (value: Date | d3.NumberValue) =>
    format.format(value instanceof Date ? value : new Date(+value));
}

/**
 * Tick labels for these dates, always with the year: month and year when
 * every date is the first of a month ("Jan 2026"), else in full.
 */
export function dateTickFormat(dates: Date[], locale?: string) {
  if (!dates.every((d) => +d3.timeMonth.floor(d) === +d))
    return dateFormat(locale);
  const format = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
  });
  return (value: Date | d3.NumberValue) =>
    format.format(value instanceof Date ? value : new Date(+value));
}

/** The least space between two labels on an x axis. */
const labelGap = 4;

/** Write every k-th of these labels, k as small as lets the longest fit. */
export const everyLabel = (labels: string[], step: number) => {
  const widest = d3.max(labels, (l) => textWidthAt(l, tickSize)) ?? 0;
  return Math.max(1, Math.ceil((widest + labelGap) / (step || 1)));
};

/**
 * The axis under a time scale: about one label per dateTickSpacing
 * pixels, and fewer if they would touch, since D3 may give more ticks
 * than asked for.
 */
export function dateAxis(
  time: d3.ScaleTime<number, number>,
  locale?: string,
): d3.Axis<Date | d3.NumberValue> {
  const [x0, x1] = time.range();
  const shown = time.ticks(tickCount(time, dateTickSpacing));
  const format = dateTickFormat(shown, locale);
  const k = everyLabel(shown.map(format), (x1 - x0) / shown.length);
  return d3
    .axisBottom(time)
    .tickValues(shown.filter((_, i) => i % k === 0))
    .tickFormat(format);
}
