// src/charts/matrix/chordDiagram.ts
import * as d3 from "d3";
import { nameLabels } from "@charts/core/nameLabels";
import type {
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";
import { amountFormat } from "@charts/core/format";
import { fadeIn, fadeName } from "@charts/core/motion";
import type { Matrix } from "@charts/core/shapes";
import {
  minTextSize,
  nameSize,
  paletteSize,
  textWidthAt,
} from "@charts/core/labelParts";

/** The ring's width, as a share of its inner radius. */
const ringShare = 0.08;

/** Space between the ring and a name. */
const nameGap = 5;

/**
 * Names shrink, down to the smallest text, until the ring has this share
 * of the radius it would have without them.
 */
const leastRing = 0.5;

/** The gap between neighboring arcs, in radians. */
const padAngle = 0.04;

/** The angles an arc or one end of a ribbon is drawn with. */
type Span = { startAngle: number; endAngle: number };

/** A ribbon's two ends, as `d3.ribbon` draws them. */
type Ends = {
  source: Span & { radius: number };
  target: Span & { radius: number };
};

/**
 * The table as a chord diagram (`d3.chord`): each name an arc round a
 * ring, as long as all it gives, and between each pair a ribbon whose
 * ends are as wide as what each gives the other. The diagonal, what a name
 * keeps, is left out: the diagram shows what flows between names. Arcs
 * and ribbons take their colors from the palette, a ribbon its larger
 * end's color, and names are written outside the ring, turned to read left
 * to right; long names are written smaller, to leave the ring room. Each arc and ribbon has its values as hover text. When values
 * change, arcs and ribbons turn to their new angles; new ones fade in.
 */
const chordDiagram: ChartFactory<Matrix> = ({ width, height, ...initial }) => {
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");
  const plot = svg.append("g");
  const ribbons = plot.append("g").attr("class", "ribbons");
  const arcs = plot.append("g").attr("class", "chord-arcs");
  const names = plot.append("g").attr("class", "chord-names");

  let size: ChartSize = { width, height };
  let opts: ChartOptions = initial;
  let current: Matrix = { names: [], values: [] };
  let destroyed = false;
  /** The angles each arc and ribbon was last drawn at, for the next move. */
  const drawn = new WeakMap<Element, object>();

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: ChartOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
  }

  function layout() {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    plot.attr("transform", `translate(${size.width / 2},${size.height / 2})`);
  }

  function render(data: Matrix, animated: boolean) {
    current = data;
    const { duration, margin } = opts;
    const smooth = animated && duration > 0;
    const format = amountFormat(opts);
    const n = data.names.length;

    // What each name gives the others, without what it keeps.
    const flows = data.names.map((_, i) =>
      data.names.map((_, j) =>
        i === j ? 0 : Math.max(0, data.values[i]?.[j] ?? 0),
      ),
    );
    const chords = d3
      .chord()
      .padAngle(n > 1 ? padAngle : 0)
      .sortSubgroups(d3.descending)(flows);

    // The names take the room round the ring.
    const most = Math.max(
      0,
      Math.min(size.width, size.height) / 2 - margin - nameGap,
    );
    const ringAt = (fontSize: number) =>
      most - (d3.max(data.names, (name) => textWidthAt(name, fontSize)) ?? 0);
    let fontSize = nameSize;
    while (fontSize > minTextSize && ringAt(fontSize) < most * leastRing)
      fontSize = Math.max(minTextSize, fontSize - 1);
    const outer = Math.max(0, ringAt(fontSize));
    const inner = outer / (1 + ringShare);
    const arc = d3.arc<Span>().innerRadius(inner).outerRadius(outer);
    const ribbon = d3.ribbon<Ends, Span & { radius: number }>();
    const withRadius = (s: Span) => ({
      startAngle: s.startAngle,
      endAngle: s.endAngle,
      radius: inner,
    });
    const color = (i: number) => (i % paletteSize) + 1;

    // Turns each mark from the angles it was drawn at to its new ones.
    const tween = <T extends object>(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      marks: d3.Selection<SVGPathElement, any, any, any>,
      angles: (d: never) => T,
      draw: (a: T) => string | null,
    ) => {
      marks.each(function (d) {
        const to = angles(d as never);
        const from = (drawn.get(this) as T | undefined) ?? to;
        drawn.set(this, to);
        const path = d3.select(this);
        if (smooth && from !== to) {
          const between = d3.interpolate(from, to);
          path
            .transition()
            .duration(duration)
            .attrTween("d", () => (t) => draw(between(t) as T) ?? "");
        } else {
          path.interrupt().attr("d", draw(to));
        }
      });
    };

    const groupText = (g: d3.ChordGroup) =>
      `${data.names[g.index]}: ${format(g.value)} out`;
    const groupPaths = arcs
      .selectAll<SVGPathElement, d3.ChordGroup>("path.chord-arc")
      .data(chords.groups, (g) => data.names[g.index])
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "chord-arc")
          .call((p) => p.append("title"))
          .call((p) => fadeIn(p, smooth, duration)),
      )
      .attr("data-color", (g) => color(g.index));
    groupPaths.select("title").text(groupText);
    tween(
      groupPaths,
      (g: d3.ChordGroup) => ({
        startAngle: g.startAngle,
        endAngle: g.endAngle,
      }),
      arc,
    );

    const ribbonKey = (c: d3.Chord) =>
      `${data.names[c.source.index]}|${data.names[c.target.index]}`;
    const ribbonPaths = ribbons
      .selectAll<SVGPathElement, d3.Chord>("path.ribbon")
      .data(chords, ribbonKey)
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "ribbon")
          .call((p) => p.append("title"))
          .call((p) => fadeIn(p, smooth, duration)),
      )
      .attr("data-color", (c) =>
        color(
          c.source.value >= c.target.value ? c.source.index : c.target.index,
        ),
      );
    ribbonPaths.select("title").text((c) => {
      const [a, b] = [data.names[c.source.index], data.names[c.target.index]];
      return `${a} → ${b}: ${format(c.source.value)}\n${b} → ${a}: ${format(c.target.value)}`;
    });
    tween(
      ribbonPaths,
      (c: d3.Chord) => ({
        source: withRadius(c.source),
        target: withRadius(c.target),
      }),
      (e: Ends) => ribbon(e) as unknown as string | null,
    );

    // A name at the middle of its arc, pointing out, turned round on the
    // left half so it reads left to right.
    const middle = (g: d3.ChordGroup) => (g.startAngle + g.endAngle) / 2;
    const flipped = (g: d3.ChordGroup) => middle(g) > Math.PI;
    const place = (g: d3.ChordGroup) =>
      `rotate(${(middle(g) * 180) / Math.PI - 90}) translate(${outer + nameGap},0)${
        flipped(g) ? " rotate(180)" : ""
      }`;
    const texts = nameLabels<d3.ChordGroup>(
      names,
      chords.groups,
      (g) => data.names[g.index],
      groupText,
      (t) =>
        t
          .attr("class", "chord-name")
          .attr("dy", "0.35em")
          .attr("transform", place)
          .call((t) => fadeIn(t, smooth, duration)),
    )
      .attr("text-anchor", (g) => (flipped(g) ? "end" : "start"))
      .style("font-size", `${fontSize}px`)
      .text((g) => data.names[g.index]);
    (smooth ? texts.transition().duration(duration) : texts).attr(
      "transform",
      place,
    );
  }

  function update(data: Matrix, options?: ChartOptions) {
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

export default chordDiagram;
