// src/charts/motion.ts
// How charts move: new marks fading in. See #25: the radial tree and arc
// diagram still have their own copies, to move here in that refactor.
import type * as d3 from "d3";

/**
 * The name of the fade-in transition. It differs from the move's (unnamed)
 * transition, so a move doesn't cancel the fade; `destroy` interrupts it
 * by this name.
 */
export const fadeName = "fade";

/**
 * Fades the selection in from opacity 0 over `duration`, or does nothing
 * when `smooth` is false (an immediate update).
 */
export function fadeIn(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s: d3.Selection<any, any, any, any>,
  smooth: boolean,
  duration: number,
) {
  if (!smooth) return;
  s.attr("opacity", 0)
    .transition(fadeName)
    .duration(duration)
    .attr("opacity", 1);
}
