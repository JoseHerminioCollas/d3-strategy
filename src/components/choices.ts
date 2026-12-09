export type Choice<T extends string> = { value: T; label: string };

/** Turns a record of `{ label }` entries into choices, keyed by the record's keys. */
export const choicesFrom = <T extends string>(
  record: Record<T, { label: string }>,
): Choice<T>[] =>
  (Object.keys(record) as T[]).map((value) => ({
    value,
    label: record[value].label,
  }));
