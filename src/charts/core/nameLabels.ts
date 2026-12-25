// src/charts/core/nameLabels.ts
// Names written beside or on a chart's marks, with hover text of their own:
// a name may be too small to read, and is easier to point at than its mark.
import type * as d3 from "d3";

/**
 * Draws a text for each datum in `layer`, each in a group with its hover
 * text. `setUp` gets the new texts, to place them before they are shown.
 * Returns all the texts, for the chart to write and move.
 */
export function nameLabels<D>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layer: d3.Selection<SVGGElement, any, any, any>,
  data: D[],
  key: (d: D) => string,
  hover: (d: D) => string,
  setUp: (texts: d3.Selection<SVGTextElement, D, SVGGElement, unknown>) => void,
) {
  const groups = layer
    .selectAll<SVGGElement, D>("g.name-label")
    .data(data, key)
    .join((enter) => {
      const g = enter.append("g").attr("class", "name-label");
      g.append("title");
      g.append("text").call(setUp);
      return g;
    });
  groups.select("title").text(hover);
  return groups.select<SVGTextElement>("text");
}
