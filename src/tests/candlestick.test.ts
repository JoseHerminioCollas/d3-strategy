import candlestick from "@charts/candles/candlestick";
import type { Candles } from "@charts/core/shapes";
import { bitcoinMonths, bitcoinPrices, bitcoinWeeks } from "../data/bitcoin";
import { sharePrices } from "../data/samples";
import { jitterCandles } from "../jitter";
import { describeChartContract } from "./chartContract";
import { candlestickOptions } from "./options";

const day = (n: number) => new Date(2024, 0, n);

/** A rising week, then a falling one with half its volume. */
const data: Candles = {
  volumeUnit: "coins",
  candles: [
    {
      start: day(1),
      end: day(8),
      open: 10,
      high: 20,
      low: 5,
      close: 15,
      volume: 100,
    },
    {
      start: day(8),
      end: day(15),
      open: 15,
      high: 18,
      low: 8,
      close: 9,
      volume: 50,
      trades: 7,
    },
  ],
};

const changed: Candles = {
  ...data,
  candles: data.candles.map((c) => ({ ...c, close: c.close + 1, high: 25 })),
};

describeChartContract(
  "candlestick",
  candlestick,
  { data, changed, empty: { candles: [] }, marks: "rect.candle-body" },
  candlestickOptions,
);

const draw = (of: Candles, options = candlestickOptions) => {
  const chart = candlestick({ width: 300, height: 300, ...options });
  chart.update(of);
  return chart;
};
const numbers = (chart: Element, selector: string, name: string) =>
  Array.from(chart.querySelectorAll(selector), (el) =>
    Number(el.getAttribute(name)),
  );

test("a body runs from the opening to the closing price, inside its wick", () => {
  const chart = draw(data);
  const tops = numbers(chart, "rect.candle-body", "y");
  const heights = numbers(chart, "rect.candle-body", "height");
  const highs = numbers(chart, "line.candle-wick", "y1");
  const lows = numbers(chart, "line.candle-wick", "y2");
  // One scale: the bodies are 5 and 6 tall, the wicks 15 and 10.
  const px = heights[0] / 5;
  expect(heights[1]).toBeCloseTo(6 * px);
  expect(lows[0] - highs[0]).toBeCloseTo(15 * px);
  expect(lows[1] - highs[1]).toBeCloseTo(10 * px);
  // The first week's high is 5 over its close; both bodies' tops are at 15.
  expect(tops[0] - highs[0]).toBeCloseTo(5 * px);
  expect(tops[1]).toBeCloseTo(tops[0]);
});

test("tells rising from falling periods", () => {
  const chart = draw(data);
  expect(
    Array.from(chart.querySelectorAll("g.candle"), (g) =>
      g.getAttribute("data-direction"),
    ),
  ).toEqual(["rising", "falling"]);
  expect(chart.querySelector(".candle-key")).toHaveTextContent("RoseFell");
});

test("a candle's width shows its volume, or nothing", () => {
  const [a, b] = numbers(draw(data), "rect.candle-body", "width");
  expect(b).toBeCloseTo(a / 2);
  const even = draw(data, { ...candlestickOptions, widthBy: "even" });
  const [c, d] = numbers(even, "rect.candle-body", "width");
  expect(d).toBeCloseTo(c);
});

test("a price that did not move is still drawn", () => {
  const [first] = data.candles;
  const chart = draw({ candles: [{ ...first, close: first.open }] });
  const [height] = numbers(chart, "rect.candle-body", "height");
  expect(height).toBeGreaterThan(1);
});

test("hover text has the period and every figure with its unit", () => {
  const chart = draw(data, {
    ...candlestickOptions,
    unit: "US$",
    locale: "en-US",
  });
  const texts = Array.from(
    chart.querySelectorAll("g.candle title"),
    (t) => t.textContent,
  );
  expect(texts[1]).toBe(
    [
      "Jan 8, 2024 to Jan 14, 2024",
      "Open: 15 US$",
      "High: 18 US$",
      "Low: 8 US$",
      "Close: 9 US$",
      "Volume: 50 coins",
      "Trades: 7",
    ].join("\n"),
  );
  expect(texts[0]).not.toContain("Trades");
});

const isWhole = ({ candles }: Candles) => {
  candles.forEach((c, i) => {
    expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
    expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
    expect(c.volume).toBeGreaterThanOrEqual(0);
    if (i) {
      expect(c.open).toBeCloseTo(candles[i - 1].close, 5);
      expect(+c.start).toBe(+candles[i - 1].end);
    }
  });
};

test("Bitcoin's candles follow on, and hold only its daily closing prices", () => {
  expect(bitcoinWeeks.candles).toHaveLength(52);
  expect(bitcoinMonths.candles).toHaveLength(11);
  const last = bitcoinPrices[bitcoinPrices.length - 1];
  expect(bitcoinWeeks.candles[51].close).toBe(last.value);
  for (const set of [bitcoinWeeks, bitcoinMonths]) {
    isWhole(set);
    for (const c of set.candles) {
      const prices = bitcoinPrices
        .filter(({ date }) => date >= c.start && date < c.end)
        .map(({ value }) => value);
      expect(prices[prices.length - 1]).toBe(c.close);
      expect(c.high).toBe(Math.max(c.open, ...prices));
      expect(c.low).toBe(Math.min(c.open, ...prices));
    }
  }
  expect(bitcoinMonths.candles.map((c) => c.start.getDate())).toEqual(
    Array(11).fill(1),
  );
});

test("the animation keeps every candle whole", () => {
  isWhole(sharePrices);
  let moved = sharePrices;
  for (let i = 0; i < 50; i++) moved = jitterCandles(moved, 3);
  isWhole(moved);
  expect(moved).not.toEqual(sharePrices);
});
