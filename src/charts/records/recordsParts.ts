// src/charts/records/recordsParts.ts
// Pieces the records charts share: a field's title and unit, a row's
// hover text and a field's scale.
import * as d3 from "d3";
import type { RecordField, RecordRow } from "@charts/shapes";

/**
 * A field's unit after a value: after a space when it is a word ("84
 * years"), straight after when it is a sign ("92%").
 */
export const withUnit = ({ unit }: RecordField) =>
  !unit ? "" : /^\p{L}/u.test(unit) ? ` ${unit}` : unit;

/** The lines of a field's title: its name, then its unit. */
export const titleLines = (field: RecordField) =>
  field.unit ? [field.name, field.unit] : [field.name];

/** A row's hover text: its label, then each field's value, a line each. */
export const rowTitle = (
  row: RecordRow,
  fields: RecordField[],
  format: (value: number) => string,
) =>
  [
    row.label,
    ...fields.map(
      (field, f) =>
        `${field.name}: ${format(row.values[f] ?? 0)}${withUnit(field)}`,
    ),
  ].join("\n");

/**
 * A linear scale over field `f`'s values in the rows, rounded out to nice
 * numbers. A field whose rows all share one value gets a domain around
 * it, so they are drawn mid-scale.
 */
export function fieldScale(rows: RecordRow[], f: number) {
  const scale = d3
    .scaleLinear()
    .domain(d3.extent(rows, (r) => r.values[f]) as [number, number])
    .nice();
  const [a, b] = scale.domain();
  if (a === undefined || a === b) scale.domain([(a ?? 0) - 1, (a ?? 0) + 1]);
  return scale;
}
