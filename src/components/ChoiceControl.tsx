import type { Choice } from "./choices";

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
        {choices.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </span>
  </label>
);

export default ChoiceControl;
