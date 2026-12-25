// src/charts/core/contract.ts
export type ChartSize = {
  width: number;
  height: number;
};

/**
 * Options every chart accepts. Charts extend this with their own. The
 * caller passes every required option: a chart holds no defaults, so
 * its values come from the host (in this repo, src/presets.ts).
 */
export type ChartOptions = {
  /** Space around the plot area, in the chart's own units. */
  margin: number;
  /** Transition length in ms. 0 applies every change synchronously. */
  duration: number;
  /** Accessible name for the chart. */
  label: string;
  /**
   * Language tag for numbers on the axes, such as "de-DE". Left out,
   * numbers follow the browser's locale.
   */
  locale?: string;
  /**
   * The unit of the values, such as "billion US$" or "%". A chart that
   * writes values, on an axis or on its marks, writes the unit beside
   * them, and every chart of values has it in the hover text. What is
   * measured is for the host to say, in a title. Charts of points, records
   * and links between nodes have no use for it.
   */
  unit?: string;
};

export type ChartElement<
  D,
  O extends ChartOptions = ChartOptions,
> = HTMLElement & {
  /**
   * Render `data`. With `options`, first replace the current options
   * with them (they are a complete set). Without `options`, keep the
   * current ones. Safe to call any number of times.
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
