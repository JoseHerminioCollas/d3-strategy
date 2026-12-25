// Made-up data, to show a chart rather than a fact. Issue #59 is to replace
// it with real data.
import type { Matrix } from "@charts/core/shapes";

/**
 * Thousands of customers moving from the row's phone to the column's,
 * over a year; the diagonal is those who stayed.
 */
export const phoneSwitches: Matrix = {
  names: ["Xlon 3", "Edge2002", "Zento 5", "Orbo Max", "Pyxo 12"],
  values: [
    [62, 14, 9, 5, 3],
    [18, 48, 11, 6, 2],
    [7, 12, 35, 8, 4],
    [4, 9, 6, 22, 3],
    [2, 3, 5, 4, 12],
  ],
};
