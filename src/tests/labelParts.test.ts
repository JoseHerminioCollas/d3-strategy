import * as d3 from "d3";
import { numberFormat } from "@charts/core/format";
import { tickCount, xTickSpacing, yTickSpacing } from "@charts/core/labelParts";

test("asks for one tick per spacing of an axis's length, at least 2", () => {
  expect(tickCount(300, 50)).toBe(6);
  expect(tickCount(80, 50)).toBe(2);
  expect(tickCount(0, 50)).toBe(2);
  expect(tickCount(d3.scaleLinear().range([280, 20]), 30)).toBe(8);
});

test("an x axis leaves more room per number than a y axis", () => {
  expect(xTickSpacing).toBeGreaterThan(yTickSpacing);
});

test("numbers show the decimals their axis's own step needs", () => {
  const y = d3.scaleLinear().domain([0, 2]);
  // About 10 ticks step by 0.2; 2 ticks step by 1, with no decimals.
  expect(numberFormat(y)(1)).toBe("1.0");
  expect(numberFormat(y, undefined, 2)(1)).toBe("1");
});
