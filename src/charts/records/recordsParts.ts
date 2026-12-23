// src/charts/records/recordsParts.ts
// Pieces the records charts share: a field's title, a row's
// hover text and a field's scale.
import * as d3 from "d3";
import { withUnit } from "@charts/core/labelParts";
import type { RecordField, RecordRow } from "@charts/core/shapes";

/** The lines of a field's title: its name, then its unit. */
export const titleLines = (field: RecordField) =>
  field.unit ? [field.name, field.unit] : [field.name];

/**
 * The ways a field's title can be written, longest first: name and unit;
 * a word a line, then the unit; a word a line, with the unit left to the
 * hover text. A chart takes the first that leaves it enough room.
 */
export const titleStyles: ((field: RecordField) => string[])[] = [
  titleLines,
  (field) => [...field.name.split(" "), ...(field.unit ? [field.unit] : [])],
  (field) => field.name.split(" "),
];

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
