// src/charts/dated/datedParts.ts
// Pieces the dated charts share.
import * as d3 from "d3";
import type { ChartOptions } from "@charts/core/contract";
import { amountFormat, dateFormat } from "@charts/core/format";
import type { DatedValue } from "@charts/core/shapes";

/**
 * Hover text for a chart that draws its values as one path, which has no
 * mark per date: a see-through band per value, from halfway to the date
 * before to halfway to the date after, the plot's full height, each with
 * its date and value as hover text. Drawn in `g`, which goes over the
 * chart's other marks. `sorted` is in date order.
 */
export function drawDateBands(
  g: d3.Selection<SVGGElement, undefined, null, undefined>,
  sorted: DatedValue[],
  x: d3.ScaleTime<number, number>,
  y: d3.ScaleLinear<number, number>,
  options: Pick<ChartOptions, "locale" | "unit">,
) {
  const day = dateFormat(options.locale);
  const amount = amountFormat(options);
  const [left, right] = x.range();
  const [bottom, top] = y.range();
  const xs = sorted.map((d) => x(d.date));
  const edge = (i: number) =>
    i <= 0 ? left : i >= xs.length ? right : (xs[i - 1] + xs[i]) / 2;
  g.attr("class", "date-bands");
  const bands = g
    .selectAll<SVGRectElement, DatedValue>("rect")
    .data(sorted)
    .join((enter) =>
      enter
        .append("rect")
        .attr("class", "date-band")
        .call((r) => r.append("title")),
    )
    .attr("x", (_, i) => edge(i))
    .attr("width", (_, i) => Math.max(0, edge(i + 1) - edge(i)))
    .attr("y", top)
    .attr("height", Math.max(0, bottom - top));
  bands.select("title").text((d) => `${day(d.date)}: ${amount(d.value)}`);
}
