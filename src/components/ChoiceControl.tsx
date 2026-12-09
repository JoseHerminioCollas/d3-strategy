import type { Choice } from "./choices";

type ChoiceControlProps<T extends string> = {
  title: string;
  choices: Choice<T>[];
  selected: T;
  onSelect: (value: T) => void;
};

/** One button per choice; the selected one is marked with aria-pressed. */
const ChoiceControl = <T extends string>({
  title,
  choices,
  selected,
  onSelect,
}: ChoiceControlProps<T>) => (
  <section aria-label={title}>
    <h2>{title}</h2>
    {choices.map(({ value, label }) => (
      <button
        key={value}
        type="button"
        aria-pressed={value === selected}
        onClick={() => onSelect(value)}
      >
        {label}
      </button>
    ))}
  </section>
);

export default ChoiceControl;
