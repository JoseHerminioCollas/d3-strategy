// src/charts/core/format.ts
import * as d3 from "d3";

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
  return (value: d3.NumberValue) => format.format(+value);
}

/** Labels for single values, such as a bar's value: up to one decimal. */
export function valueFormat(locale?: string) {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (value: number) => format.format(value);
}

/** Tick labels for dates: day and short month, in the given locale. */
export function dateFormat(locale?: string) {
  const format = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  });
  return (value: Date | d3.NumberValue) =>
    format.format(value instanceof Date ? value : new Date(+value));
}
