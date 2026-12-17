/** A choice; choices with the same `group` are shown under its heading. */
export type Choice<T extends string> = {
  value: T;
  label: string;
  group?: string;
};

/** Turns a record of `{ label }` entries into choices, keyed by the record's keys. */
export const choicesFrom = <T extends string>(
  record: Record<T, { label: string }>,
): Choice<T>[] =>
  (Object.keys(record) as T[]).map((value) => ({
    value,
    label: record[value].label,
  }));

/**
 * Turns a record of `{ label }` entries into choices under group headings:
 * groups in the order of `groups`, entries alphabetical by label in each.
 * `groupOf` names an entry's group, a key of `groups`, whose value is the
 * heading.
 */
export const groupedChoices = <T extends string, G extends string>(
  record: Record<T, { label: string }>,
  groupOf: (value: T) => G,
  groups: Record<G, string>,
): Choice<T>[] =>
  (Object.keys(groups) as G[]).flatMap((group) =>
    choicesFrom(record)
      .filter(({ value }) => groupOf(value) === group)
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((choice) => ({ ...choice, group: groups[group] })),
  );
