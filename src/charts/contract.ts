// src/charts/contract.ts
export type ChartSize = {
  width: number;
  height: number;
};

/** Options every chart accepts. Charts extend this with their own. */
export type ChartOptions = {
  margin?: number;
  /** Transition length in ms. 0 applies every change synchronously. */
  duration?: number;
  /** Accessible name for the chart. */
  label?: string;
};

export type ChartElement<
  D,
  O extends ChartOptions = ChartOptions,
> = HTMLElement & {
  /**
   * Render `data`. With `options`, first replace the current options:
   * fields left out return to their defaults. Without `options`, keep
   * the current ones. Safe to call any number of times.
   */
  update(data: D, options?: O): void;
  /** Optional. Re-layout for a new size, keeping the current data. */
  resize?(size: ChartSize): void;
  /** Stop all work the chart started. The host removes the element. */
  destroy(): void;
};

export type ChartFactory<D, O extends ChartOptions = ChartOptions> = (
  init: ChartSize & O,
) => ChartElement<D, O>;
