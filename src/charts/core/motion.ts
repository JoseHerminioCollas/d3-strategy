// src/charts/core/motion.ts
// How charts move: changes as transitions, and new marks fading in.
import type * as d3 from "d3";

// D3's Selection type is invariant in its parameters, so `any` is the only
// bound that accepts every selection here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnySelection = d3.Selection<any, any, any, any>;

/**
 * Returns the chart's `animate` helper: it wraps a selection in a
 * transition over `duration` when `animated` and `duration > 0`, and
 * otherwise returns the selection itself, so the change applies at once
 * (rule 12). Transition and Selection share attr() and call(), so one code
 * path serves both.
 *
 * Axes that should appear in place on load, and move only once drawn with
 * data, take `animator(animated && axesDrawn, duration)`.
 */
export function animator(animated: boolean, duration: number) {
  const smooth = animated && duration > 0;
  return <S extends AnySelection>(s: S): S =>
    (smooth ? s.transition().duration(duration) : s) as unknown as S;
}

/**
 * The name of the fade-in transition. It differs from the move's (unnamed)
 * transition, so a move doesn't cancel the fade; `destroy` interrupts it
 * by this name.
 */
export const fadeName = "fade";

/**
 * Fades the selection in from opacity 0 over `duration`, or does nothing
 * for an immediate update (`animated` false or `duration` 0). A fade cut short, as by a
 * resize that interrupts the chart's transitions, leaves the marks fully
 * shown rather than part-way: on a phone the first resize can come while
 * the marks are still nearly transparent.
 */
export function fadeIn(s: AnySelection, animated: boolean, duration: number) {
  if (!animated || duration <= 0) return;
  s.attr("opacity", 0)
    .transition(fadeName)
    .duration(duration)
    .attr("opacity", 1)
    .on("interrupt cancel", function (this: Element) {
      this.setAttribute("opacity", "1");
    });
}
