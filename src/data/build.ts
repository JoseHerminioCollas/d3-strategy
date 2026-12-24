// Helpers the data files share.
import type { DatedValue, Flows } from "@charts/core/shapes";

/** One value per day from `start` (year, month, day), in local time. */
export const daily = (
  [year, month, day]: [number, number, number],
  values: number[],
): DatedValue[] =>
  values.map((value, i) => ({
    date: new Date(year, month - 1, day + i),
    value,
  }));

/** Rounded to `digits` decimals. */
export const rounded = (value: number, digits: number) =>
  Number(value.toFixed(digits));

/**
 * Flows from rows of [from, to, amount]: the nodes where flows start, then
 * those where they end, each sorted by its total, largest first, with any
 * "Other …" node last.
 */
export const flowsOf = (
  rows: readonly (readonly [string, string, number])[],
  unit: string,
): Flows => {
  const ordered = (end: 0 | 1) => {
    const totals = new Map<string, number>();
    for (const row of rows) {
      totals.set(row[end], (totals.get(row[end]) ?? 0) + row[2]);
    }
    const other = (id: string) => +id.startsWith("Other ");
    return [...totals.keys()].sort(
      (a, b) => other(a) - other(b) || totals.get(b)! - totals.get(a)!,
    );
  };
  return {
    unit,
    nodes: [...ordered(0), ...ordered(1)].map((id) => ({ id })),
    links: rows.map(([source, target, value]) => ({ source, target, value })),
  };
};
