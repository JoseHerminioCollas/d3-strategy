// src/tests/records.ts
// Records the records chart tests share.
import type { Records } from "@charts/core/shapes";

export const records: Records = {
  fields: [
    { name: "Height", unit: "cm" },
    { name: "Weight", unit: "kg" },
    { name: "Age" },
    { name: "Fit", unit: "%" },
  ],
  rows: [
    { label: "Ann", values: [170, 60, 30, 80] },
    { label: "Bob", values: [180, 80, 40, 70] },
    { label: "Cy", values: [160, 70, 20, 90] },
  ],
};

/** The same rows and fields with other values. */
export const changedRecords: Records = {
  fields: records.fields,
  rows: [
    { label: "Ann", values: [172, 62, 31, 82] },
    { label: "Bob", values: [175, 85, 41, 68] },
    { label: "Cy", values: [158, 66, 22, 91] },
  ],
};
