// src/charts/candles/candlestick.ts
import * as d3 from "d3";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import {
  amountFormat,
  dateAxis,
  dateFormat,
  numberFormat,
  valueAxisLeft,
} from "@charts/core/format";
import {
  drawStepKey,
  stepKeyWidth,
  tickCount,
  yTickSpacing,
} from "@charts/core/labelParts";
import { animator, fadeIn, fadeName } from "@charts/core/motion";
import type { Candle, Candles } from "@charts/core/shapes";
import { drawYUnit, yTitleRise } from "@charts/core/unit";

type CandlestickOptions = ChartOptions & {
  /**
   * What a candle's width shows: "volume", how much was traded in its
   * period next to the busiest one, or nothing: all are as wide.
   */
  widthBy: "volume" | "even";
  /** What the parts of a candle are called, in the key and hover text. */
  words: Record<
    | "rising"
    | "falling"
    | "open"
    | "high"
    | "low"
    | "close"
    | "volume"
    | "trades",
    string
  >;
};

/** The part of its period's room the widest candle takes. */
const widest = 0.8;

/** No candle is thinner or flatter than this, in px, so it can be seen. */
const least = 1.5;

/** From the unit's baseline up to the middle of the key's squares. */
const keyRise = 4;

const keyOf = (c: Candle) => c.start.getTime();

/** A period that ends at the price it started at counts as rising. */
const rises = (c: Candle) => c.close >= c.open;

/** The first and last day of a candle's period, or its only day. */
const periodText = ({ start, end }: Candle, day: (date: Date) => string) => {
  const [first, last] = [day(start), day(d3.timeDay.offset(end, -1))];
  return first === last || end <= start ? first : `${first} to ${last}`;
};

/**
 * Prices over time, a candle per period: the body runs from the opening to
 * the closing price, and the wick from the lowest to the highest. A period
 * whose price rose is hollow and one whose price fell is filled, so the two
 * differ by more than color. The date axis is true to time: a candle stands
 * in the middle of its period. The price axis doesn't start at zero, as
 * the changes would be too small to see.
 */
const candlestick: ChartFactory<Candles, CandlestickOptions> = ({
  width,
  height,
  ...initial
}) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleTime();
  const y = d3.scaleLinear();

  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const candles = svg.append("g").attr("class", "candles");
  const key = svg.append("g").attr("class", "candle-key");
  const keySteps = key.append("g");

  let size: ChartSize = { width, height };
  let opts: CandlestickOptions = initial;
  let current: Candles = { candles: [] };
  let destroyed = false;
  let axesDrawn = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: CandlestickOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    const { margin, unit, words } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    drawYUnit(svg, unit, margin);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    const steps = [
      { level: 1, text: words.rising },
      { level: 2, text: words.falling },
    ];
    drawStepKey(keySteps, steps);
    const left = size.width - margin - stepKeyWidth(steps);
    key.attr(
      "transform",
      `translate(${left},${margin - yTitleRise - keyRise})`,
    );
  }

  /** A candle's hover text: its period, then each figure on its own line. */
  function titleOf(volumeUnit?: string) {
    const { locale, unit, words } = opts;
    const day = dateFormat(locale);
    const price = amountFormat({ locale, unit });
    const volume = amountFormat({ locale, unit: volumeUnit });
    const count = amountFormat({ locale });
    return (c: Candle) =>
      [
        periodText(c, day),
        `${words.open}: ${price(c.open)}`,
        `${words.high}: ${price(c.high)}`,
        `${words.low}: ${price(c.low)}`,
        `${words.close}: ${price(c.close)}`,
        `${words.volume}: ${volume(c.volume)}`,
        ...(c.trades === undefined
          ? []
          : [`${words.trades}: ${count(c.trades)}`]),
      ].join("\n");
  }

  function render(data: Candles, animated: boolean) {
    current = data;
    const { duration, locale, margin, widthBy } = opts;
    const animate = animator(animated, duration);
    const animateAxis = animator(animated && axesDrawn, duration);

    const sorted = d3.sort(data.candles, keyOf);
    const lo = d3.min(sorted, (c) => c.low) ?? 0;
    const hi = d3.max(sorted, (c) => c.high) ?? 1;
    y.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice();
    const left = valueAxisLeft(y, margin, locale);
    x.domain(
      sorted.length
        ? [sorted[0].start, sorted[sorted.length - 1].end]
        : [new Date(0), new Date(1)],
    ).range([left, Math.max(left, size.width - margin)]);

    const most = d3.max(sorted, (c) => c.volume) || 1;
    const room = (c: Candle) => Math.max(0, x(c.end) - x(c.start));
    const middle = (c: Candle) => x(c.start) + room(c) / 2;
    const wide = (c: Candle) =>
      Math.max(
        least,
        room(c) * widest * (widthBy === "volume" ? c.volume / most : 1),
      );
    const tall = (c: Candle) =>
      Math.max(least, Math.abs(y(c.open) - y(c.close)));

    /** Puts the parts of the candles in `s` in their places. */
    const place = (
      s: d3.Selection<SVGGElement, Candle, SVGGElement, undefined>,
      move: ReturnType<typeof animator>,
    ) => {
      move(s.select<SVGLineElement>("line.candle-wick"))
        .attr("x1", middle)
        .attr("x2", middle)
        .attr("y1", (c) => y(c.high))
        .attr("y2", (c) => y(c.low));
      move(s.select<SVGRectElement>("rect.candle-body"))
        .attr("x", (c) => middle(c) - wide(c) / 2)
        .attr("width", wide)
        // One too flat to see is drawn round its price.
        .attr("y", (c) => (y(c.open) + y(c.close) - tall(c)) / 2)
        .attr("height", tall);
    };

    const now = animator(false, 0);
    const marks = candles
      .selectAll<SVGGElement, Candle>("g.candle")
      .data(sorted, keyOf)
      .join((enter) => {
        const g = enter.append("g").attr("class", "candle");
        g.append("title");
        g.append("rect").attr("class", "candle-room");
        g.append("line").attr("class", "candle-wick");
        g.append("rect").attr("class", "candle-body");
        // New candles appear in their places.
        place(g, now);
        fadeIn(g, animated, duration);
        return g;
      })
      .attr("data-direction", (c) => (rises(c) ? "rising" : "falling"));
    marks.select("title").text(titleOf(data.volumeUnit));
    // The whole height of a period answers the pointer, as candles are thin.
    marks
      .select("rect.candle-room")
      .attr("x", (c) => x(c.start))
      .attr("width", room)
      .attr("y", margin)
      .attr("height", Math.max(0, size.height - 2 * margin));
    place(marks, animate);

    yAxis.attr("transform", `translate(${left},0)`);
    animateAxis(xAxis).call(dateAxis(x, locale));
    const yTicks = tickCount(y, yTickSpacing);
    animateAxis(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, locale, yTicks)),
    );
    if (sorted.length) axesDrawn = true;
    key.attr("display", sorted.length ? null : "none");
  }

  function update(data: Candles, options?: CandlestickOptions) {
    if (destroyed) return;
    if (options) {
      setOptions(options);
      layout();
    }
    render(data, true);
  }

  function resize(next: ChartSize) {
    if (destroyed) return;
    size = next;
    root.selectAll("*").interrupt();
    layout();
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    root.selectAll("*").interrupt().interrupt(fadeName);
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default candlestick;
