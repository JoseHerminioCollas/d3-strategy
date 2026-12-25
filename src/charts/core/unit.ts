// src/charts/core/unit.ts
// What a chart's scales say (#58): the unit of its values, written beside
// them, and the titles of axes. Both are on a light background.
import * as d3 from "d3";
import type { ChartOptions, ChartSize } from "./contract";
import { minTextSize, nameSize, textWidthAt } from "./labelParts";
import { firstFit } from "./labels";

/** Space kept between a label and the chart's edges. */
export const labelEdge = 4;
/** Extra room under an x axis's numbers for its title. */
export const xTitleRoom = 12;
/** From an x axis down to its title's baseline, under the numbers. */
export const xTitleDrop = 32;
/** From the top of a y axis up to its title's baseline. */
export const yTitleRise = 12;
/** Extra room above a y axis for its title, under a key. */
export const yTitleRoom = 14;

/** The size, from the name size down, at which `text` fits `width`. */
export const fittingSize = (text: string, width: number, size = nameSize) =>
  firstFit(size, minTextSize, (s) =>
    textWidthAt(text, s) <= width ? true : null,
  )?.size ?? minTextSize;

/** Space either side of a label inside its background. */
const chipPad = 4;

/** About how wide a letter is in a sans-serif font, as a part of its size. */
const letterWidth = (letter: string) =>
  /[ijl.,' ]/.test(letter)
    ? 0.27
    : /[frt()]/.test(letter)
      ? 0.36
      : /[mwMW%]/.test(letter)
        ? 0.88
        : /[A-Z]/.test(letter)
          ? 0.65
          : /[cksvxyz]/.test(letter)
            ? 0.51
            : 0.59;

/**
 * The width of a label's background. It shows, so it has to fit the text
 * more closely than textWidthAt, which takes every letter to be as wide.
 */
export const chipWidth = (text: string, size = nameSize) =>
  d3.sum(text, letterWidth) * size + 2 * chipPad;

/**
 * Writes a scale's label, if any, in `parent` on a background with rounded
 * corners, which sets it apart from the names and values round it. The
 * text's baseline is at y, and the background starts, ends or has its
 * middle at x, by `anchor`. With no text, nothing is there.
 * `kind` tells the unit from an axis's title, as a chart may have both.
 */
export function drawScaleLabel(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parent: d3.Selection<any, any, any, any>,
  kind: "unit" | "axis-label",
  text: string | undefined,
  [x, y]: [number, number],
  anchor: "start" | "middle" | "end" = "start",
  size = nameSize,
) {
  const width = text ? chipWidth(text, size) : 0;
  const left =
    anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
  const chip = parent
    .selectAll<SVGGElement, string>(`g.${kind}`)
    .data(text ? [text] : [])
    .join((enter) => {
      const g = enter.append("g").attr("class", `scale-label ${kind}`);
      g.append("rect").attr("rx", 4);
      g.append("text")
        .attr("class", "axis-title")
        .attr("text-anchor", "middle");
      return g;
    })
    .attr("transform", `translate(${left},${y})`);
  chip
    .select("rect")
    .attr("y", -size)
    .attr("width", width)
    .attr("height", (size * 4) / 3);
  chip
    .select("text")
    .attr("x", width / 2)
    .style("font-size", `${size}px`)
    .text((t) => t);
}

/** Writes the unit of the values beside them. */
export const drawUnit = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parent: d3.Selection<any, any, any, any>,
  unit: string | undefined,
  at: [number, number],
  anchor?: "start" | "middle" | "end",
  size?: number,
) => drawScaleLabel(parent, "unit", unit, at, anchor, size);

/** Writes the unit above a value axis at the left that starts at `top`. */
export const drawYUnit = (
  svg: d3.Selection<SVGSVGElement, undefined, null, undefined>,
  unit: string | undefined,
  top: number,
) => drawUnit(svg, unit, [labelEdge, top - yTitleRise]);

/**
 * Sets the `viewBox` of a chart with a value axis at the bottom, and
 * writes the unit under the axis's numbers, at the right. Returns the size
 * left for the chart to lay itself out in: all of it with no unit.
 */
export function frameXUnit(
  svg: d3.Selection<SVGSVGElement, undefined, null, undefined>,
  { width, height }: ChartSize,
  { unit, margin }: Pick<ChartOptions, "unit" | "margin">,
): ChartSize {
  const left = Math.max(0, height - (unit ? xTitleRoom : 0));
  svg.attr("viewBox", [0, 0, width, height]);
  drawUnit(svg, unit, [width - margin, left - margin + xTitleDrop], "end");
  return { width, height: left };
}
