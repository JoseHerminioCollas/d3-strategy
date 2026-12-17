import type { Choice } from "./choices";

const option = <T extends string>({ value, label }: Choice<T>) => (
  <option key={value} value={value}>
    {label}
  </option>
);

/**
 * The choices as options, with each run of choices that share a group
 * under one heading.
 */
const options = <T extends string>(choices: Choice<T>[]) =>
  choices
    .reduce<{ group?: string; choices: Choice<T>[] }[]>((runs, choice) => {
      const last = runs[runs.length - 1];
      if (last && last.group === choice.group) last.choices.push(choice);
      else runs.push({ group: choice.group, choices: [choice] });
      return runs;
    }, [])
    .flatMap(({ group, choices }) =>
      group === undefined
        ? choices.map(option)
        : [
            <optgroup key={group} label={group}>
              {choices.map(option)}
            </optgroup>,
          ],
    );

type ChoiceControlProps<T extends string> = {
  title: string;
  choices: Choice<T>[];
  selected: T;
  onSelect: (value: T) => void;
  /**
   * Every choice this control can ever offer. The width fits the longest, so
   * it stays the same when `choices` is a filtered part of them.
   */
  allChoices?: Choice<T>[];
};

/**
 * A labelled drop-down list of the choices; the selected one is shown.
 * Choices with a group are listed under its heading.
 *
 * Hidden copies of every name share a grid cell with the drop-down, so the
 * browser makes the cell as wide as the longest name and the drop-down fills
 * it: no name is cut off, and the width never changes.
 */
const ChoiceControl = <T extends string>({
  title,
  choices,
  selected,
  onSelect,
  allChoices = choices,
}: ChoiceControlProps<T>) => (
  <label className="control">
    <span className="control-title">{title}</span>
    <span className="select-fit">
      {allChoices.map(({ value, label }) => (
        <span key={value} className="select-sizer" aria-hidden="true">
          {label}
        </span>
      ))}
      <select
        value={selected}
        onChange={(event) => onSelect(event.target.value as T)}
      >
        {options(choices)}
      </select>
    </span>
  </label>
);

export default ChoiceControl;
