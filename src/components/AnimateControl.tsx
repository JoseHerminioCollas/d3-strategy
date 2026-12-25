type AnimateControlProps = {
  label: string;
  animationOn: boolean;
  setAnimationOn: (value: boolean) => void;
  disabled?: boolean;
};

/** Play when off (what a click does), pause when on. Hidden from screen readers. */
const Icon = ({ on }: { on: boolean }) => (
  <svg className="icon" viewBox="0 0 10 10" aria-hidden="true">
    {on ? (
      <>
        <rect x="1.5" y="1" width="2.5" height="8" />
        <rect x="6" y="1" width="2.5" height="8" />
      </>
    ) : (
      <path d="M2 1 L9 5 L2 9 Z" />
    )}
  </svg>
);

/**
 * A label like the drop-downs' titles, and a button that is only the symbol.
 * The label names the button; aria-pressed says whether the animation is on,
 * and the filled background and the play/pause icon show it.
 */
const AnimateControl = ({
  label,
  animationOn,
  setAnimationOn,
  disabled = false,
}: AnimateControlProps) => (
  <label className="control">
    <span className="control-title">{label}</span>
    <button
      disabled={disabled}
      type="button"
      className="icon-button"
      aria-pressed={animationOn}
      onClick={() => setAnimationOn(!animationOn)}
    >
      <Icon on={animationOn} />
    </button>
  </label>
);

export default AnimateControl;
