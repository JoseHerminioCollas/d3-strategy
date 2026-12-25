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
  lineHeight,
  minTextSize,
  tickCount,
  tickSize,
  xTickSpacing,
  yTickSpacing,
} from "@charts/core/labelParts";
import { firstFit, wrapWords } from "@charts/core/labels";
import {
  drawScaleLabel,
  fittingSize,
  labelEdge,
  xTitleDrop,
  xTitleRoom,
  yTitleRise,
} from "@charts/core/unit";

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

/** Space between a key's title and its squares or circles. */
const keyTitleGap = 8;

/** The most lines a key's title is written over. */
const keyTitleLines = 2;

/** Room kept between a key's title and the chart's left edge. */
const keyTitleEdge = 4;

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
 * The inset (see pointScales) at which marks drawn round the points, such
 * as hexagons, stay inside the plot. `overflow` gives how far they reach
 * past the plot's edge at an inset; the inset grows by that much until
 * nothing does. It is never more than a third of the chart's shorter side,
 * so in a very small chart the marks can still be cut.
 */
export function fittingInset(
  { width, height }: { width: number; height: number },
  overflow: (inset: number) => number,
): number {
  const limit = Math.min(width, height) / 3;
  let inset = 0;
  while (inset < limit) {
    const over = overflow(inset);
    if (over <= 0.01) return inset;
    inset = Math.min(limit, inset + Math.max(1, over));
  }
  return inset;
}

/** The corners of a pointer target, which is all but a circle. */
const targetCorners = 16;

/**
 * An area round each place for the pointer to hit, larger than a small
 * dot: a circle of `radius`, cut halfway to each neighbor, so the nearest
 * point answers. As paths, relative to each place.
 */
export function pointTargets(places: Placed[], radius: number): string[] {
  if (!places.length) return [];
  const delaunay = d3.Delaunay.from(places);
  const circle = d3.range(targetCorners).map((k): Placed => {
    const angle = (k * 2 * Math.PI) / targetCorners;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
  return places.map(([px, py], i) => {
    let shape = circle;
    // Of points at one place only one has neighbors, which `find` gives;
    // a point on its own has a neighbor -1.
    for (const j of delaunay.neighbors(delaunay.find(px, py, i))) {
      if (!places[j]) continue;
      const nx = places[j][0] - px;
      const ny = places[j][1] - py;
      const half = (nx * nx + ny * ny) / 2;
      // Points at the same place can't be told apart: the top one answers.
      if (!half) continue;
      // Above zero on the neighbor's side of the line halfway to it.
      const past = ([x, y]: Placed) => x * nx + y * ny - half;
      shape = shape.flatMap((a, k) => {
        const b = shape[(k + 1) % shape.length];
        const da = past(a);
        const db = past(b);
        const kept = da <= 0 ? [a] : [];
        if (da < 0 !== db < 0 && da !== db) {
          const t = da / (da - db);
          kept.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        }
        return kept;
      });
    }
    return shape.length ? `M${shape.map((c) => c.join(",")).join("L")}Z` : "";
  });
}

/** How far a shape from (x0, y0) to (x1, y1) reaches past the plot. */
export const pastEdge = (
  box: PlotBox,
  [[x0, y0], [x1, y1]]: [Placed, Placed],
) => Math.max(0, box.left - x0, box.top - y0, x1 - box.right, y1 - box.bottom);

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
 * The same scale carried on past its ends, to run from `from` to `to`:
 * every value keeps its place.
 */
function carriedOn<
  S extends
    | d3.ScaleLinear<number, number>
    | d3.ScaleLogarithmic<number, number>,
>(scale: S, from: number, to: number): S {
  const [a, b] = scale.range();
  // In a chart too small for a plot there is nothing to carry on.
  if (Math.abs(b - a) < 1) return scale;
  const free = scale.copy().clamp(false);
  return free
    .domain([free.invert(from), free.invert(to)])
    .range([from, to]) as S;
}

/**
 * Draws a bottom x axis and a left y axis along the plot's edges, all of
 * them: the scales are carried on over the inset (see pointScales), so the
 * axes meet in the corner and the y title is just above its axis. The x
 * title, if any, is written under the numbers at the right end; the y
 * title above the axis, as in the histogram.
 */
export function drawPointAxes(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  xAxis: d3.Selection<SVGGElement, any, any, any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  yAxis: d3.Selection<SVGGElement, any, any, any>,
  { x: xInset, y: yInset, box }: ReturnType<typeof pointScales>,
  options: Pick<PointsOptions, "xLabel" | "yLabel"> & { locale?: string },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  animate: (s: any) => any,
) {
  const { locale, xLabel, yLabel } = options;
  const x = carriedOn(xInset, box.left, box.right);
  const y = carriedOn(yInset, box.bottom, box.top);
  xAxis.attr("transform", `translate(0,${box.bottom})`);
  yAxis.attr("transform", `translate(${box.left},0)`);
  const xTicks = tickCount(x, xTickSpacing);
  const yTicks = tickCount(y, yTickSpacing);
  const xFormat =
    "base" in x
      ? logFormat(x, xTicks, locale)
      : numberFormat(x, locale, xTicks);
  animate(xAxis).call(
    d3.axisBottom(x).ticks(xTicks).tickFormat(xFormat).tickSizeOuter(0),
  );
  animate(yAxis).call(
    d3
      .axisLeft(y)
      .tickSizeOuter(0)
      .ticks(yTicks)
      .tickFormat(numberFormat(y, locale, yTicks)),
  );
  // A title too long for the chart is written smaller. The titles are
  // children of the axes' groups, which D3's axis leaves alone: it only
  // draws the ticks and the axis line.
  const draw = (
    axis: typeof xAxis,
    title: string | undefined,
    at: [number, number],
    anchor: "start" | "end",
  ) =>
    drawScaleLabel(
      axis,
      "axis-label",
      title,
      at,
      anchor,
      fittingSize(title ?? "", box.right - labelEdge),
    );
  draw(xAxis, xLabel, [box.right, xTitleDrop], "end");
  draw(yAxis, yLabel, [labelEdge - box.left, box.top - yTitleRise], "start");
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

/**
 * A key's title, written before the key drawn in `g` from x 0, whose left
 * end is at `left` on the chart. A title too long for the room there is
 * wrapped upward onto a second line, then written smaller; with no room
 * even so it is left out.
 */
export function drawKeyTitle(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  title: string | undefined,
  left: number,
) {
  const room = left - keyTitleGap - keyTitleEdge;
  const found = title
    ? firstFit(tickSize, minTextSize, (size) => {
        const lines = wrapWords(title, room, size);
        return lines && lines.length <= keyTitleLines ? lines : null;
      })
    : null;
  const size = found?.size ?? tickSize;
  const lines = found?.fit ?? [];
  g.selectAll("text.key-title")
    .data(lines)
    .join("text")
    .attr("class", "key-title")
    .attr("text-anchor", "end")
    .attr("x", -keyTitleGap)
    .attr("y", (_, i) => (i - lines.length + 1) * lineHeight(size))
    .attr("dy", "0.35em")
    .style("font-size", () => (size < tickSize ? `${size}px` : null))
    .text((t) => t);
}

/** Space above a level key, for a title of two lines. */
const keyRise = 4;

/** The room at the top a points chart with a level key gives it. */
export const pointKeyRoom = levelKeyRoom + keyRise;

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
  drawKeyTitle(g, title, box.right - width);
  g.attr(
    "transform",
    `translate(${box.right - width},${box.top - 14 - levelKeyRoom})`,
  );
}

const isSteps = (key: [string, string] | LevelStep[]): key is LevelStep[] =>
  typeof key[0] === "object";
