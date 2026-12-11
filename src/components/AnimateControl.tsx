/**
 * @fileoverview Receive React state variables for control
 *
 * @param {boolean} animationOn
 * @param {(value: boolean) => void} setAnimationOn
 * @param {boolean} [disabled] The current data cannot be animated
 * @returns {JSX.Element}
 */

type AnimateControlProps = {
  animationOn: boolean;
  setAnimationOn: (value: boolean) => void;
  /** The current data cannot be animated: the button is shown but off. */
  disabled?: boolean;
};

const text = {
  on: "Animation ON",
  off: "Animation OFF",
  disabled: "This chart's data has no animation",
};

const AnimateControl: React.FC<AnimateControlProps> = ({
  animationOn,
  setAnimationOn,
  disabled = false,
}) => {
  return (
    <section>
      {!animationOn && (
        <button
          onClick={() => setAnimationOn(true)}
          disabled={disabled}
          title={disabled ? text.disabled : undefined}
        >
          {text.on}
        </button>
      )}
      {animationOn && (
        <button onClick={() => setAnimationOn(false)}>{text.off}</button>
      )}
    </section>
  );
};

export default AnimateControl;
