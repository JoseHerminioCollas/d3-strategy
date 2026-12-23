// src/charts/points/pointsParts.ts
// Pieces the points charts share: the x and y scales over the points,
// their axes, each point's key and hover text, and moving the points of a
// chart that redraws from them on every frame.
import * as d3 from "d3";
import { numberFormat, valueFormat } from "@charts/core/format";
import type { Point } from "@charts/core/shapes";
import {
  drawLevelKey,
  drawStepKey,
  type LevelStep,
  levelKeyRoom,
  tickCount,
  xTickSpacing,
  yTickSpacing,
} from "@charts/core/labelParts";

/** Options every points chart takes. */
export type PointsOptions = {
  /**
   * How x is drawn: "linear", or "log" for values that span several
   * powers of ten, such as incomes. On a log scale, points at or below
   * zero sit at the axis' left end.
   */
  xScale: "linear" | "log";
  /**
   * What x, y and a point's size measure, with their units, such as
   * "Life expectancy (years)". The axes are titled with them and the
   * hover text names each value by them. Left out, an axis has no title.
   */
  xLabel?: string;
  yLabel?: string;
  sizeLabel?: string;
  /**
   * What one point and several points are, such as ["country",
   * "countries"], for charts that count them. Left out, they are points.
   */
  pointNames?: [string, string];
};

/** The words for one point and for several, by `pointNames`. */
export const pointWords = (opts: PointsOptions): [string, string] =>
  opts.pointNames ?? ["point", "points"];

/** Space between a key's title and its squares. */
const keyTitleGap = 8;

/** The plot the scales fill, and how x is drawn. */
type PlotOptions = PointsOptions & {
  width: number;
  height: number;
  margin: number;
  /** Room kept inside the plot on every side, for marks near its edges. */
  inset?: number;
  /** Extra room at the top, above the y title, as for a key. */
  topRoom?: number;
};

/** Extra room under the x axis's numbers for its title. */
const xTitleRoom = 12;

/** The plot's edges in px: the axes run along its left and bottom. */
export type PlotBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/**
 * The x and y scales over the points, and the plot they fill: from
 * `margin` to the edge, with more room at the bottom for an x title,
 * less `inset` on every side. y is linear; x is linear or log
 * (`xScale`). Linear scales are made nice; a log scale ends at the data,
 * since nice would stretch it to the next power of ten. A single value
 * gets room round it.
 */
export function pointScales(
  data: Point[],
  {
    width,
    height,
    margin,
    inset = 0,
    topRoom = 0,
    xScale,
    xLabel,
  }: PlotOptions,
) {
  const box: PlotBox = {
    left: margin,
    top: margin + topRoom,
    right: Math.max(margin, width - margin),
    bottom: Math.max(margin, height - margin - (xLabel ? xTitleRoom : 0)),
  };
  const domain = (values: number[]): [number, number] => {
    const [lo = 0, hi = 1] = d3.extent(values);
    return lo === hi ? [lo - 1, hi + 1] : [lo, hi];
  };
  const xRange = [
    box.left + inset,
    Math.max(box.left + inset, box.right - inset),
  ];
  let x: d3.ScaleLinear<number, number> | d3.ScaleLogarithmic<number, number>;
  if (xScale === "log") {
    // Only values above zero have a place on a log scale.
    const [lo = 1, hi = 10] = d3.extent(
      data.filter((p) => p.x > 0),
      (p) => p.x,
    );
    x = d3
      .scaleLog()
      .domain(lo === hi ? [lo / 10, hi * 10] : [lo, hi])
      .range(xRange)
      .clamp(true);
  } else {
    x = d3
      .scaleLinear()
      .domain(domain(data.map((p) => p.x)))
      .range(xRange)
      .nice();
  }
  const y = d3
    .scaleLinear()
    .domain(domain(data.map((p) => p.y)))
    .range([Math.max(box.top + inset, box.bottom - inset), box.top + inset])
    .nice();
  return { x, y, box };
}

/**
 * Tick labels for a log scale: about `count` of them, at 1, 2 and 5
 * times each power of ten as room allows (D3's choice), in the locale.
 */
function logFormat(
  scale: d3.ScaleLogarithmic<number, number>,
  count: number,
  locale?: string,
) {
  const shown = scale.tickFormat(count);
  const format = valueFormat(locale);
  return (value: d3.NumberValue) => (shown(value) ? format(+value) : "");
}

/**
 * Draws a bottom x axis and a left y axis along the plot's edges. The x
 * title, if any, is written under the numbers at the right end; the y
 * title above the axis, as in the histogram.
 */
export function drawPointAxes(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  xAxis: d3.Selection<SVGGElement, any, any, any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  yAxis: d3.Selection<SVGGElement, any, any, any>,
  { x, y, box }: ReturnType<typeof pointScales>,
  options: Pick<PointsOptions, "xLabel" | "yLabel"> & { locale?: string },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  animate: (s: any) => any,
) {
  const { locale, xLabel, yLabel } = options;
  xAxis.attr("transform", `translate(0,${box.bottom})`);
  yAxis.attr("transform", `translate(${box.left},0)`);
  const xTicks = tickCount(x, xTickSpacing);
  const yTicks = tickCount(y, yTickSpacing);
  const xFormat =
    "base" in x
      ? logFormat(x, xTicks, locale)
      : numberFormat(x, locale, xTicks);
  animate(xAxis).call(d3.axisBottom(x).ticks(xTicks).tickFormat(xFormat));
  animate(yAxis).call(
    d3
      .axisLeft(y)
      .ticks(yTicks)
      .tickFormat(numberFormat(y, locale, yTicks)),
  );
  // The titles are children of the axes' groups, which D3's axis leaves
  // alone: it only draws the ticks and the axis line.
  xAxis
    .selectAll("text.axis-title")
    .data(xLabel ? [xLabel] : [])
    .join("text")
    .attr("class", "axis-title")
    .attr("text-anchor", "end")
    .attr("x", box.right)
    .attr("y", 30)
    .text((t) => t);
  yAxis
    .selectAll("text.axis-title")
    .data(yLabel ? [yLabel] : [])
    .join("text")
    .attr("class", "axis-title")
    .attr("text-anchor", "start")
    .attr("x", -box.left + 4)
    .attr("y", box.top - 12)
    .text((t) => t);
}

/**
 * A point's key: its label if it has one, else its place in the list, so
 * a point keeps its mark while its values change.
 */
export const pointKey = (p: Point, i: number) => p.label ?? `#${i}`;

/**
 * A point's hover text: its label, if any, then x, y and size. With
 * `xLabel`, `yLabel` and `sizeLabel` each value is on a line of its own,
 * named; without them, the values follow the label as "x, y (size)".
 */
export function pointTitle(
  options: Pick<PointsOptions, "xLabel" | "yLabel" | "sizeLabel"> & {
    locale?: string;
  },
) {
  const { xLabel, yLabel, sizeLabel, locale } = options;
  const format = valueFormat(locale);
  const named = !!(xLabel || yLabel || sizeLabel);
  return (p: Point) => {
    if (named) {
      const lines = [
        `${xLabel ?? "x"}: ${format(p.x)}`,
        `${yLabel ?? "y"}: ${format(p.y)}`,
        ...(p.size === undefined
          ? []
          : [`${sizeLabel ?? "Size"}: ${format(p.size)}`]),
      ];
      return [...(p.label ? [p.label] : []), ...lines].join("\n");
    }
    const at = `${format(p.x)}, ${format(p.y)}`;
    const size = p.size === undefined ? "" : ` (${format(p.size)})`;
    return p.label ? `${p.label}: ${at}${size}` : `${at}${size}`;
  };
}

/** A point drawn on the plot, in px. */
export type Placed = [number, number];

/**
 * For a chart that redraws everything from the points' places, such as a
 * Voronoi diagram: calls `draw` with the places, moving them from
 * `before` to `after` over `duration` when both have the same points,
 * else at once. The move is a transition on `owner`, so a new one, or
 * `interrupt`, stops it.
 */
export function movePoints(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  owner: d3.Selection<SVGGElement, any, any, any>,
  before: Placed[],
  after: Placed[],
  duration: number,
  draw: (places: Placed[]) => void,
) {
  owner.interrupt();
  if (!(duration > 0) || before.length !== after.length || !after.length) {
    draw(after);
    return;
  }
  const between = after.map((p, i) => d3.interpolate(before[i], p));
  owner
    .transition()
    .duration(duration)
    .tween("points", () => (t) => draw(between.map((f) => f(t) as Placed)));
}

/** The room at the top a points chart with a level key gives it. */
export const pointKeyRoom = levelKeyRoom;

/**
 * A key to the shading levels on a line of its own above the y title, its
 * right end over the plot's: the room `pointKeyRoom`, passed to
 * pointScales as `topRoom`. Two ends give the five levels between them
 * (drawLevelKey); a list of steps gives just those levels (drawStepKey).
 * A `title`, such as "Countries per hexagon", is written before it.
 */
export function drawPointKey(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  key: [string, string] | LevelStep[],
  box: PlotBox,
  title?: string,
) {
  const squares = g
    .selectAll<SVGGElement, undefined>("g.level-key")
    .data([undefined])
    .join("g") as unknown as d3.Selection<
    SVGGElement,
    undefined,
    null,
    undefined
  >;
  const width = isSteps(key)
    ? drawStepKey(squares, key)
    : drawLevelKey(squares, key);
  g.selectAll("text.key-title")
    .data(title ? [title] : [])
    .join("text")
    .attr("class", "key-title")
    .attr("text-anchor", "end")
    .attr("x", -keyTitleGap)
    .attr("dy", "0.35em")
    .text((t) => t);
  g.attr(
    "transform",
    `translate(${box.right - width},${box.top - 14 - levelKeyRoom})`,
  );
}

const isSteps = (key: [string, string] | LevelStep[]): key is LevelStep[] =>
  typeof key[0] === "object";
