# The chart contract (draft)

> Status: in use. The charts in `src/charts` follow this contract and pass the conformance suite. The contract can still change; see [Open questions](#open-questions).
>
> The code samples below are also in the source tree, which is the version that is built and tested: `src/charts/core/contract.ts`, `src/charts/numbers/histogram.ts`, `src/charts/core/motion.ts`, `src/hooks/useChart.ts`, `src/tests/chartContract.ts` and the chart-module block in `eslint.config.js`.

## Why

D3 is a DOM library. Its strongest features (data joins, transitions, zoom, brush, drag, force simulations) work by owning and mutating real DOM nodes. This repository lets D3 own its part of the DOM and keeps the D3 code free of any framework, so that:

- Examples from the D3 documentation and Observable carry over with a mechanical restructuring: the D3 calls stay the same, and each line is sorted into "build once" or "run on every update" (see [Porting a D3 example](#porting-a-d3-example)).
- Chart code outlives frameworks. The same chart runs in React, Vue, Svelte, plain HTML, an Observable notebook, or Node with jsdom.
- Charts are tested by calling a function and checking the DOM, with no framework render harness.
- D3 joins and transitions work natively, because nodes are updated in place, not rebuilt.

The framework's only job is to give the chart a place in the page, pass it data, and clean it up. That job is done by a thin adapter, one per framework.

## The contract at a glance

A chart is a **factory function**. The host calls it once and gets back a root `<div>` that carries the chart's methods. Inside the root the chart draws with `<svg>`, `<canvas>` or both, and can add HTML such as tooltips and legends. The root is both the thing the host puts in the page and the handle it uses to control the chart.

| Step | Called by | When | What the chart does |
|---|---|---|---|
| **Create**: `factory({ width, height, ...options })` | Host | Once, when the chart is needed | Builds the root `<div>` and the static structure inside it (axis groups, mark groups) and returns the detached root. Draws no data. |
| **Mount** | Host | Right after create | Nothing. The host appends the element wherever it likes. |
| **Update**: `chart.update(data, options?)` | Host | Whenever the data or options change | Applies new options if given, then joins the data to existing nodes and transitions them to their new state. Never replaces the root. |
| **Resize**: `chart.resize(size)` (optional) | Host | When the container's size changes | Re-lays out existing nodes for the new size, without animating. |
| **Events**: `chart:<name>` | Chart | When the user interacts | Dispatches a bubbling `CustomEvent` on its root. The host listens with `addEventListener`. |
| **Destroy**: `chart.destroy()` | Host | Before the element is thrown away | Stops transitions, timers and simulations. Later calls do nothing. The host removes the element. |

In plain JavaScript the whole lifecycle is a few lines:

```js
const options = { margin: 30, duration: 750, label: "Values", thresholds: 5, yLabel: "Count" };
const chart = histogram({ width: 360, height: 360, ...options }); // create
container.append(chart);                              // mount
chart.update(data);                                   // update, as often as needed
chart.update(data, { ...options, thresholds: 10 });   // update with new options
chart.resize({ width: 720, height: 360 });            // resize, if the container changes
chart.destroy(); chart.remove();                      // destroy
```

### Who is responsible for what

| The host (framework or page) | The chart (D3 only) |
|---|---|
| Owns application state and data | Owns everything inside its root element |
| Decides when to create, update, resize and destroy | Decides how to draw, animate and lay out |
| Notices size changes, for example with a `ResizeObserver` | Never measures the page |
| Listens for `chart:<name>` events | Reports interaction as events, never calls the host |
| Supplies theme through CSS | Uses class names, `currentcolor` and CSS custom properties |

Nothing crosses that line except options, data, sizes and events. That is what lets the same chart run under any host.

## How other libraries do it

The major chart libraries arrived at the same lifecycle independently. Any stateful component placed in a page it does not control needs a way to be mounted, updated, resized, torn down and listened to, so the shape is forced by the problem rather than by taste.

| Library | Create | Update | Resize | Destroy | Events |
|---|---|---|---|---|---|
| Apache ECharts | `echarts.init(el)` | `setOption(option)` | `resize()` | `dispose()` | `chart.on(name, fn)` |
| Chart.js | `new Chart(el, config)` | change `chart.data`, then `update()` | `resize()`, or automatic | `destroy()` | callbacks in the config |
| Plotly.js | `Plotly.newPlot(el, ...)` | `Plotly.react(el, ...)` | `Plotly.Plots.resize(el)` | `Plotly.purge(el)` | `el.on("plotly_click", fn)` |
| Vega / vega-embed | `await embed(el, spec)` | `view.data(name, values).run()` | autosize | `result.finalize()` | `view.addSignalListener(...)` |
| uPlot | `new uPlot(opts, data, el)` | `setData(data)` | `setSize(size)` | `destroy()` | hooks in the options |
| **This contract** | `factory({ width, height, ...options })` | `update(data, options?)` | `resize(size)` | `destroy()` | `CustomEvent` on the root |

Where this contract makes a different choice from most of them:

- **Charts are D3 code, not configuration.** The libraries above are driven by option objects. Here a chart is ordinary D3, so examples from the D3 documentation and Observable carry over once they are split into build-once and per-update parts. The shared lifecycle confirms the contract's shape; it does not cover this part, which is this repository's own claim.
- **The element is the handle.** ECharts and Chart.js return a separate instance object. Here the methods live on the root `<div>` itself (Plotly does something similar with its `<div>`), so there is nothing extra to keep track of. Method names must therefore never shadow DOM properties.
- **Events are standard DOM events.** Most libraries use their own emitters or callbacks. `CustomEvent`s bubble and work with every framework's normal event handling.
- **Creation is synchronous.** vega-embed returns a Promise, so its wrappers must handle a component that disappears before the chart is ready. A synchronous factory avoids that.
- **New options replace old ones.** Like most libraries, `update` takes data and configuration together. Unlike ECharts, which merges new options into old ones by default, options passed to `update` are a complete set that replaces the previous options. Merging is a known source of bugs: a field removed by the host would otherwise stay set inside the chart. Charts also hold no defaults, so every value the chart uses is visible in the host.
- **The host decides when the size changed**, as with ECharts. Chart.js can watch its container itself. Keeping measurement in the host keeps charts testable without a browser; the React adapter adds the `ResizeObserver` so users still get automatic resizing.

[EXISTING_LIBRARIES.md](EXISTING_LIBRARIES.md) covers these differences in more depth, along with D3 projects worth reviewing.

## The interface

```ts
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
```

Size is kept apart from the other options. It is given once at creation and changed only through `resize()`, so a data or option update never changes the layout size by accident.

## Rules

1. **No framework imports.** A chart module imports D3 and nothing else: no hooks, no JSX, no store. The one exception is D3's framework-free map companions, which the geo charts need: `topojson-client` and the `world-atlas` map data (and the type-only `geojson` and `topojson-specification`).
2. **Create once.** The factory builds a root `<div>` and the static structure inside it (an `<svg>`, `<canvas>` or `<table>`, axis groups, mark groups) and returns the detached root. It does not draw data.
3. **Update in place.** `update(data, options?)` uses data joins (`selection.join`) on existing nodes and may animate with transitions. It never replaces the root and never clears and rebuilds what is inside it. Calling it again with the same data and options changes nothing. It handles empty data without throwing.
4. **Options are complete; new ones replace the old.** A chart holds no defaults: the factory and `update` take the complete set of required options, and the host supplies every value (in this repository, from `src/presets.ts`). When `update` receives options, they replace the current ones as a whole. When it receives none, the current options stay. An option whose absence means the platform's behavior, such as `locale` (the browser's locale), may be optional. An option that changes structure (switching between SVG and canvas, adding a legend) may replace children inside the root, never the root itself.
5. **Stay inside the root.** Every selection starts from the chart's own root. No `d3.select("body")`, no document-wide ids, so several instances can share a page.
6. **The host owns application state.** The chart renders `(data, options)`. It may keep short-lived UI state of its own, such as hover or an in-flight transition, and nothing more.
7. **Events go out as DOM events.** User interaction is reported by dispatching a `CustomEvent` named `chart:<name>` on the root, with `bubbles: true` and the payload in `detail`. Charts never receive framework callbacks.
8. **`destroy()` stops everything.** It interrupts transitions, stops timers and force simulations, and removes listeners the chart added outside its own nodes. After `destroy()`, `update()` and `resize()` do nothing.
9. **Styling comes from CSS.** Marks get class names and use `currentcolor`; colors and sizes come from stylesheets and CSS custom properties, not inline values. The root gets the class `chart` so stylesheets can give it `position: relative` for HTML overlays such as tooltips. Theming works the same in every host.
10. **Size comes from the host.** An `<svg>` gets a `viewBox` from `width` and `height`, so by default it scales with its container like an image. A chart whose layout should change with its size (tick count, label placement, margins in pixels) implements `resize(size)`, which re-lays out the existing nodes and redraws the current data without animating. A `<canvas>` chart must implement `resize()`, since a canvas does not scale cleanly. The chart never measures the page; the host decides when the size has changed, for example with a `ResizeObserver`. A chart whose shape is set by its data, such as a tree, may offer an option to make its height follow its content: it then takes only the width from the host, its `viewBox` is that width by the content's height, and the `<svg>`'s `height: auto` gives the chart the content's shape. The host's height is not used. The conformance suite checks only the `viewBox` width for such a chart (`contentHeight` in its fixture).
11. **Accessible by default.** The root gets `role="img"` and an `aria-label` from `label`, and the label follows option changes. A chart made of HTML text, such as a table, gets `role="group"` instead: `img` would hide its text from screen readers.
12. **Testable.** `duration: 0` makes `update()` apply final attributes synchronously, so tests can check them right away. Anything random or time-based can be passed in through options. The same option serves people who ask their system for less motion: the app passes `duration: 0` when `prefers-reduced-motion` is set (`src/hooks/useReducedMotion.ts`).
13. **Method names never shadow DOM properties.** The methods live on an HTML element, so names like `remove`, `title`, `hidden` or `style` are not allowed. `update`, `resize` and `destroy` are safe; a chart that adds methods checks its names against `HTMLElement` first.

## A chart that follows the contract

```ts
// src/charts/numbers/histogram.ts
import * as d3 from "d3";
import type { ChartFactory, ChartOptions, ChartSize } from "@charts/core/contract";
import { numberFormat } from "@charts/core/format";
import { animator } from "@charts/core/motion";
import { tickCount, xTickSpacing, yTickSpacing } from "@charts/core/labelParts";

type HistogramOptions = ChartOptions & {
  /** Approximate number of bins. */
  thresholds: number;
  /** The y axis's title, such as "Count", written above the axis. */
  yLabel: string;
};

/** The space between neighboring bars, in the chart's units. */
const binGap = 2;

const histogram: ChartFactory<number[], HistogramOptions> = ({
  width,
  height,
  ...initial
}) => {
  // The root is an HTML element, so canvas or HTML overlays can be added later.
  const root = d3.create("div").attr("class", "chart").attr("role", "img");
  const svg = root.append("svg");

  const x = d3.scaleLinear();
  const y = d3.scaleLinear();

  const bars = svg
    .append("g")
    .attr("class", "bins")
    .attr("fill", "currentcolor");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");
  const yTitle = svg
    .append("text")
    .attr("class", "axis-title")
    .attr("text-anchor", "middle");

  let size: ChartSize = { width, height };
  let opts: HistogramOptions = initial;
  let current: number[] = [];
  let destroyed = false;

  // Rule 4: new options replace the current ones as a whole.
  function setOptions(options: HistogramOptions) {
    opts = options;
    root.attr("aria-label", opts.label);
    yTitle.text(opts.yLabel);
  }

  // Everything that depends on size or margin lives here.
  function layout() {
    const { margin } = opts;
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    x.range([margin, size.width - margin]);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
    // The title sits above the axis's top tick, in the top margin.
    yTitle.attr("x", margin).attr("y", margin - 12);
  }

  function render(data: number[], animated: boolean) {
    current = data;
    const { duration } = opts;
    // Animate when allowed and duration > 0; otherwise apply immediately (rule 12).
    const animate = animator(animated, duration);

    // The bins share the axis's nice domain and ticks, so they end where
    // the axis does: the largest value falls in the last bin, not in an
    // extra one past it.
    const [lo = 0, hi = 1] = d3.extent(data);
    x.domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice(opts.thresholds);
    const [x0, x1] = x.domain();
    // A tick at the domain's end would start a bin of its own.
    const thresholds = x.ticks(opts.thresholds).filter((t) => t < x1);
    const bins = d3.bin().domain([x0, x1]).thresholds(thresholds)(data);
    y.domain([0, d3.max(bins, (d) => d.length) ?? 1]);

    const rects = bars
      .selectAll<SVGRectElement, d3.Bin<number, number>>("rect")
      .data(bins)
      .join((enter) =>
        enter
          .append("rect")
          .attr("class", "bin")
          .attr("y", y(0))
          .attr("height", 0),
      );

    animate(rects)
      .attr("x", (d) => x(d.x0!) + binGap / 2)
      .attr("width", (d) => Math.max(0, x(d.x1!) - x(d.x0!) - binGap))
      .attr("y", (d) => y(d.length))
      .attr("height", (d) => y(0) - y(d.length));

    const xTicks = tickCount(x, xTickSpacing);
    animate(xAxis).call(
      d3
        .axisBottom(x)
        .ticks(xTicks)
        .tickFormat(numberFormat(x, opts.locale, xTicks)),
    );
    const yTicks = tickCount(y, yTickSpacing);
    animate(yAxis).call(
      d3
        .axisLeft(y)
        .ticks(yTicks)
        .tickFormat(numberFormat(y, opts.locale, yTicks)),
    );
  }

  function update(data: number[], options?: HistogramOptions) {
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
    root.selectAll("*").interrupt();
  }

  setOptions(initial);
  layout();
  return Object.assign(root.node()!, { update, resize, destroy });
};

export default histogram;
```

The `<svg>` has a `viewBox` but no `width` or `height`, so it fills the width of the root and keeps its aspect ratio.

`animate` comes from `animator()`, which every chart shares. It wraps a selection in a transition when the chart should move, and otherwise returns the selection itself, so the change applies at once. Transition and Selection share `attr()` and `call()`, so `render()` has one code path for both:

```ts
// src/charts/core/motion.ts
// D3's Selection type is invariant in its parameters, so `any` is the only
// bound that accepts every selection here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnySelection = d3.Selection<any, any, any, any>;

export function animator(animated: boolean, duration: number) {
  const smooth = animated && duration > 0;
  return <S extends AnySelection>(s: S): S =>
    (smooth ? s.transition().duration(duration) : s) as unknown as S;
}
```

## Porting a D3 example

A D3 example (from the D3 gallery or an Observable notebook) is one block that runs once, top to bottom. A typical histogram looks like this:

```js
// The shape of a typical D3 example: everything runs once.
const bins = d3.bin().thresholds(20)(values);

const x = d3.scaleLinear()
  .domain([bins[0].x0, bins[bins.length - 1].x1])
  .range([marginLeft, width - marginRight]);
const y = d3.scaleLinear()
  .domain([0, d3.max(bins, (d) => d.length)])
  .range([height - marginBottom, marginTop]);

const svg = d3.create("svg").attr("viewBox", [0, 0, width, height]);

svg.append("g")
  .attr("fill", "steelblue")
  .selectAll()
  .data(bins)
  .join("rect")
  .attr("x", (d) => x(d.x0) + 1)
  .attr("width", (d) => x(d.x1) - x(d.x0) - 1)
  .attr("y", (d) => y(d.length))
  .attr("height", (d) => y(0) - y(d.length));

svg.append("g")
  .attr("transform", `translate(0,${height - marginBottom})`)
  .call(d3.axisBottom(x));

return svg.node();
```

The D3 calls stay the same in a contract chart. What changes is **when each line runs**. Sort every line into one of three places:

| Where it goes | What belongs there | In the example above |
|---|---|---|
| **The factory** (runs once) | Creating elements that exist for the chart's whole life: the root `<div>`, the `<svg>`, the groups that hold marks and axes. Creating the scales, without domains or ranges. | `d3.create("svg")`, each `svg.append("g")`, `d3.scaleLinear()` |
| **`layout()`** (runs at creation and on `resize()`) | Everything that depends on size or margins: `viewBox`, scale ranges, axis group transforms. | `.attr("viewBox", ...)`, `.range(...)`, `.attr("transform", ...)` on the axis group |
| **`render(data)`** (runs on every `update()`) | Everything that depends on data: computing bins or layouts, scale domains, the data joins and their attributes, calling the axes. | `d3.bin()...(values)`, `.domain(...)`, `.selectAll().data(bins).join("rect").attr(...)`, `.call(d3.axisBottom(x))` |

Then:

1. **Keep the selections you appended in the factory** in variables (`bars`, `xAxis`) and join into them in `render()`, instead of appending new groups each time. Appending in `render()` is the most common porting mistake: every update adds another copy of the chart.
2. **Give `selectAll()` a selector**, such as `selectAll("rect")`. The example's empty `selectAll()` works once, but on the second update it would not find the existing bars, so the join could not reuse them.
3. **Set entering elements' starting state** in the join's `enter` function (for example bars with height 0 at the baseline), so new marks grow in instead of appearing at once.
4. **Wrap attribute changes in transitions** where the chart should animate. In this repository's charts the `animate()` helper from `animator()` (`src/charts/core/motion.ts`) does this and also honors `duration: 0` (rule 12).
5. **Guard against empty data.** Examples assume data exists (`bins[0].x0`); a chart must not throw on `[]` (rule 3). Use fallbacks such as `bins[0]?.x0 ?? 0`.
6. **Replace inline colors with `currentcolor` and a class** (`"steelblue"` becomes `currentcolor` on a group with a class), and set the color in CSS (rule 9).
7. **Run the conformance suite.** It catches the usual mistakes: marks drawn before `update()`, marks rebuilt instead of reused, and elements left behind after empty data.

Compare the example above with `src/charts/numbers/histogram.ts` to see the result: the D3 calls match line for line; they are grouped differently.

Most of what surrounds the D3 code (the root, the options, `update`, `resize`, `destroy`, the `destroyed` flag) is the same in every chart. A shared helper that provides it once, so a chart file holds little more than the example's own D3 code, is planned in [#13](https://github.com/goatstone/d3-strategy/issues/13).

## Hosts

The same chart in plain HTML:

```js
const options = { margin: 30, duration: 750, label: "Values", thresholds: 5, yLabel: "Count" };
const chart = histogram({ width: 360, height: 360, ...options });
document.querySelector("#app").append(chart);
chart.update([1, 2, 2, 3, 8]);
chart.update([1, 2, 2, 3, 8], { ...options, thresholds: 10, label: "Finer bins" });
chart.addEventListener("chart:select", (e) => console.log(e.detail));
```

The React adapter. This is the only React-specific code a chart needs:

```tsx
// src/hooks/useChart.ts
import { useEffect, useRef } from "react";
import type {
  ChartElement,
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";

const shallowEqual = (a?: object, b?: object) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = Object.keys(ra);
  return (
    keys.length === Object.keys(rb).length &&
    keys.every((k) => Object.is(ra[k], rb[k]))
  );
};

export function useChart<D, O extends ChartOptions>(
  factory: ChartFactory<D, O>,
  size: ChartSize,
  data: D,
  options: O,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartElement<D, O> | null>(null);
  const applied = useRef<{ data?: D; options?: O }>({});
  // The size the host asked for, read by the ResizeObserver for the aspect ratio.
  const appliedSize = useRef<ChartSize>(size);
  const { width, height } = size;

  // Create the chart once per factory, at the current size.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = factory({ ...size, ...options });
    chartRef.current = chart;
    applied.current = { options };
    appliedSize.current = size;
    container.replaceChildren(chart);

    // Tell the chart when its container changes width, keeping the aspect
    // ratio of the requested size. Charts without resize() simply scale
    // through their viewBox.
    let observer: ResizeObserver | undefined;
    if (chart.resize && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(([entry]) => {
        const shown = entry.contentRect.width;
        const aspect = appliedSize.current.height / appliedSize.current.width;
        if (shown > 0) chart.resize?.({ width: shown, height: shown * aspect });
      });
      observer.observe(container);
    }

    return () => {
      observer?.disconnect();
      chart.destroy();
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factory]);

  // Apply a new size from the host. Compared by value, so a size object
  // written inline does not resize the chart on every render.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const previous = appliedSize.current;
    if (previous.width === width && previous.height === height) return;
    appliedSize.current = { width, height };
    chart.resize?.({ width, height });
  }, [factory, width, height]);

  // Push data and options in. Options written inline are a new object on
  // every render, so they are compared field by field and passed to the
  // chart only when a value actually changed.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const optionsChanged = !shallowEqual(applied.current.options, options);
    if (!optionsChanged && applied.current.data === data) return;
    // Options are a complete set (rule 4), so changed ones replace the
    // chart's current options as a whole.
    chart.update(data, optionsChanged ? options : undefined);
    applied.current = { data, options };
  }, [factory, data, options]);

  return containerRef;
}
```

```tsx
const ref = useChart(histogram, { width: 360, height: 360 }, data, {
  ...presetOptions, // margin, duration and the rest, from the host's presets
  thresholds,
  label: "Values",
});
return <div ref={ref} />;
```

Effects run in order, so on mount (and when the factory changes, for example when the user picks another chart type) the chart is created before it receives data. React StrictMode's double mount calls `destroy()` and creates a fresh chart, which the contract makes safe. Options and size can be written inline: the adapter compares them field by field and only passes them on when a value changed. A changed size reaches the chart through `resize()`, so the chart keeps its elements. The adapter watches the container with a `ResizeObserver` and calls `resize()` when the chart has one; the observer is disconnected in the same cleanup. Chart events bubble, so the host can listen on the container with `addEventListener("chart:select", ...)`.

## Tests

These tests are specific to the histogram. Every chart also runs the shared conformance suite described in [Checking that a chart follows the contract](#checking-that-a-chart-follows-the-contract).

```ts
import histogram from "@charts/numbers/histogram";
import { histogramOptions } from "./options";

test("draws one bar per bin and updates in place", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 2, 3, 8]);
  const first = chart.querySelectorAll("rect.bin");
  expect(first.length).toBeGreaterThan(0);

  chart.update([1, 3, 3, 3, 8]);
  expect(chart.querySelector("rect.bin")).toBe(first[0]); // same node, not rebuilt
});

test("the thresholds option changes the number of bins", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40];
  chart.update(data, { ...histogramOptions, thresholds: 2 });
  const coarse = chart.querySelectorAll("rect.bin").length;
  chart.update(data, { ...histogramOptions, thresholds: 20 });
  expect(chart.querySelectorAll("rect.bin").length).toBeGreaterThan(coarse);
});

test("resize keeps the bars and redraws them at the new size", () => {
  const chart = histogram({ width: 300, height: 300, ...histogramOptions });
  chart.update([1, 2, 2, 3, 8]);
  const bar = chart.querySelector("rect.bin")!;
  const before = Number(bar.getAttribute("width"));

  chart.resize?.({ width: 600, height: 300 });
  expect(chart.querySelector("rect.bin")).toBe(bar);
  expect(Number(bar.getAttribute("width"))).toBeGreaterThan(before);
});
```

## Checking that a chart follows the contract

A chart follows the contract when it passes three checks. Each one covers the rules the others cannot.

| Check | Covers | When it runs |
|---|---|---|
| **Types** (`ChartFactory` in `contract.ts`) | The shape: size and options in, an `HTMLElement` with `update`, `resize` and `destroy` out, and the data and option types | `tsc`, in the editor and the build |
| **Lint rule** | Rule 1 (imports), rule 5 (page-wide selections), rule 10 (reading the page) | `eslint`, in the editor and CI |
| **Conformance tests** | Rules 2, 3, 4, 5, 8, 10, 11 and 13 at runtime | `vitest`, in CI |

### Lint rule

Add this block to `eslint.config.js`, inside the `tseslint.config(...)` call. It applies only to chart modules.

```js
// Chart modules: CONTRACT.md rules 1, 5 and 10
{
  files: ["src/charts/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            // Anything except d3, d3-* packages, D3's map companions
            // (topojson-client, world-atlas and their GeoJSON/TopoJSON
            // types), relative paths and @charts/*
            regex:
              "^(?!d3$|d3-|topojson-client$|topojson-specification$|geojson$|world-atlas/|\\.\\.?/|@charts/)",
            message:
              "Chart modules import only D3, its map companions and other chart modules (CONTRACT.md rule 1).",
          },
        ],
      },
    ],
    "no-restricted-globals": [
      "error",
      { name: "document", message: "Select from the chart's root, not the document (rule 5)." },
      { name: "window", message: "Charts get their size from the host, not the page (rule 10)." },
    ],
    "no-restricted-syntax": [
      "error",
      {
        selector:
          "CallExpression[callee.object.name='d3'][callee.property.name=/^select(All)?$/][arguments.0.type='Literal']",
        message: "d3.select(\"...\") searches the whole page. Select from the chart's root (rule 5).",
      },
      {
        selector: "CallExpression[callee.name=/^select(All)?$/][arguments.0.type='Literal']",
        message: "select(\"...\") searches the whole page. Select from the chart's root (rule 5).",
      },
    ],
  },
},
```

The import rule allows `d3`, `d3-*` packages, relative paths and other chart modules, and blocks everything else, including `react`. Calls on a selection, such as `svg.selectAll("rect")`, are allowed; only page-wide `d3.select("...")` and `select("...")` are blocked. `d3.create("div")` is fine: D3 uses `document` internally, but the chart code does not. Tested with ESLint 9.20.

### Conformance tests

One shared suite checks the behavior that types and lint cannot. Every chart's test file calls it once.

```ts
// src/tests/chartContract.ts
import { describe, expect, test } from "vitest";
import type { ChartFactory, ChartOptions } from "@charts/core/contract";

export type ContractFixture<D> = {
  /** Data the chart draws. */
  data: D;
  /** Different data that draws the same number of marks as `data`. */
  changed: D;
  /** The chart's empty value, such as []. */
  empty: D;
  /** CSS selector for the chart's data marks, such as "rect.bin". */
  marks: string;
};

const size = { width: 300, height: 300 };

const viewBoxOf = (el: Element) =>
  (el.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);

/**
 * Checks the behavior rules in CONTRACT.md that types cannot.
 * Every chart module calls this once from its test file, with complete
 * options for the chart (charts hold no defaults, rule 4).
 */
export function describeChartContract<D, O extends ChartOptions>(
  name: string,
  factory: ChartFactory<D, O>,
  fixture: ContractFixture<D>,
  base: O,
) {
  // duration: 0 keeps every change synchronous (rule 12). Options passed
  // to update() are a complete set (rule 4), so each one starts from base.
  const options = (more: Partial<ChartOptions> = {}): O => ({
    ...base,
    duration: 0,
    ...more,
  });
  const make = () => factory({ ...size, ...options() });
  const marksOf = (chart: Element) =>
    Array.from(chart.querySelectorAll(fixture.marks));

  describe(`${name} follows the chart contract`, () => {
    test("returns a detached HTML element with update and destroy (rule 2)", () => {
      const chart = make();
      expect(chart).toBeInstanceOf(HTMLElement);
      expect(chart.isConnected).toBe(false);
      expect(chart.querySelector("svg, canvas")).not.toBeNull();
      expect(typeof chart.update).toBe("function");
      expect(typeof chart.destroy).toBe("function");
    });

    test("does not draw data until update() (rule 2)", () => {
      expect(marksOf(make())).toHaveLength(0);
    });

    test("draws marks on update()", () => {
      const chart = make();
      chart.update(fixture.data);
      expect(marksOf(chart).length).toBeGreaterThan(0);
    });

    test("updates in place, reusing structure and marks (rule 3)", () => {
      const chart = make();
      const structure = Array.from(chart.querySelectorAll("*"));
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.update(fixture.changed);
      const after = marksOf(chart);
      expect(
        after,
        "fixture.changed must draw as many marks as fixture.data",
      ).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
      structure.forEach((node) => expect(chart.contains(node)).toBe(true));
    });

    test("the same data twice changes nothing (rule 3)", () => {
      const chart = make();
      chart.update(fixture.data);
      const before = chart.outerHTML;
      chart.update(fixture.data);
      expect(chart.outerHTML).toBe(before);
    });

    test("handles empty data (rule 3)", () => {
      const chart = make();
      expect(() => chart.update(fixture.empty)).not.toThrow();
      chart.update(fixture.data);
      expect(() => chart.update(fixture.empty)).not.toThrow();
    });

    test("is labelled for screen readers (rule 11)", () => {
      const chart = make();
      expect(chart.getAttribute("role")).toBe("img");
      expect(chart.getAttribute("aria-label")).toBeTruthy();
    });

    test("applies options passed to update() (rules 4, 11)", () => {
      const chart = make();
      chart.update(fixture.data, options({ label: "Changed" }));
      expect(chart.getAttribute("aria-label")).toBe("Changed");
    });

    test("keeps the current options when update() gets none (rule 4)", () => {
      const chart = make();
      chart.update(fixture.data, options({ label: "Changed" }));
      chart.update(fixture.changed);
      expect(chart.getAttribute("aria-label")).toBe("Changed");
    });

    test("keeps the same marks when options change (rule 4)", () => {
      const chart = make();
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.update(fixture.data, options({ label: "Changed" }));
      const after = marksOf(chart);
      expect(after).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("touches nothing outside its root (rule 5)", () => {
      const head = document.head.innerHTML;
      const body = document.body.innerHTML;
      const chart = make();
      chart.update(fixture.data);
      chart.update(fixture.changed, options({ label: "Changed" }));
      expect(document.head.innerHTML).toBe(head);
      expect(document.body.innerHTML).toBe(body);
    });

    test("instances do not affect each other (rule 5)", () => {
      const host = document.createElement("div");
      document.body.append(host);
      const a = make();
      const b = make();
      host.append(a, b);
      a.update(fixture.data);
      const snapshot = a.outerHTML;
      b.update(fixture.changed, options({ label: "Changed" }));
      b.destroy();
      expect(a.outerHTML).toBe(snapshot);
      host.remove();
    });

    test("does nothing after destroy() (rule 8)", () => {
      const chart = make();
      chart.update(fixture.data);
      chart.destroy();
      const snapshot = chart.outerHTML;
      const marks = marksOf(chart);
      chart.update(fixture.changed, options({ label: "Changed" }));
      chart.resize?.({ width: size.width * 2, height: size.height });
      expect(chart.outerHTML).toBe(snapshot);
      marksOf(chart).forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("an <svg> gets its viewBox from width and height (rule 10)", (ctx) => {
      const svg = make().querySelector("svg");
      if (!svg) return ctx.skip();
      expect(viewBoxOf(svg)).toEqual([0, 0, size.width, size.height]);
    });

    test("resize() re-lays out and keeps the marks (rule 10)", (ctx) => {
      const chart = make();
      if (!chart.resize) return ctx.skip();
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.resize({ width: size.width * 2, height: size.height });
      const svg = chart.querySelector("svg");
      if (svg) {
        expect(viewBoxOf(svg)).toEqual([0, 0, size.width * 2, size.height]);
      }
      const after = marksOf(chart);
      expect(after).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("a <canvas> chart implements resize() (rule 10)", (ctx) => {
      const chart = make();
      if (!chart.querySelector("canvas")) return ctx.skip();
      expect(typeof chart.resize).toBe("function");
    });

    test("methods do not shadow DOM properties (rule 13)", () => {
      const chart = make();
      const plain = document.createElement("div");
      for (const key of Object.keys(chart)) {
        expect(key in plain, `"${key}" shadows an HTMLElement property`).toBe(
          false,
        );
      }
    });
  });
}
```

A chart's test file:

```ts
// src/tests/histogram.test.ts
import histogram from "@charts/numbers/histogram";
import { describeChartContract } from "./chartContract";
import { histogramOptions } from "./options";

describeChartContract(
  "histogram",
  histogram,
  {
    data: [1, 2, 2, 3, 8],
    changed: [1, 3, 3, 3, 8],
    empty: [],
    marks: "rect.bin",
  },
  histogramOptions,
);
```

The last argument is the chart's complete options. Charts hold no defaults (rule 4), so tests take theirs from `src/tests/options.ts`, as the app takes its own from `src/presets.ts`.

The fixture's `changed` data must draw the same number of marks as `data`, so the suite can check that every mark is reused. If it does not, the test fails with a message saying so. For a histogram, keeping the same minimum and maximum keeps the same bins.

Chart-specific tests (scales, labels, edge cases in the data) go in the same file, after the contract suite.

### What still needs review

Some rules cannot be checked automatically and remain a code review item:

- **Rule 6, application state.** Whether a chart keeps state that belongs to the host is a design question.
- **Rule 7, events.** The suite cannot trigger interaction generically. Each interactive chart tests its own `chart:<name>` events.
- **Rule 8, stopping work.** jsdom cannot show that transitions, timers or force simulations stopped. The suite checks that nothing changes after `destroy()`; a chart with a simulation adds a test that its tick handler no longer runs.
- **Rule 9, styling.** Inline colors are not detected.
- **Rule 12, determinism.** Passing randomness and time in through options is a design choice the suite cannot see.

## When not to use this pattern

If a chart is a few static marks with no animation or interaction (a sparkline in a table row, say), or the page must be fully server rendered, letting the framework render the SVG and using D3 only for scales and shapes is simpler. In that style D3 is a math library. It is the exception here, not the default. [DOM_STRATEGIES.md](DOM_STRATEGIES.md) compares the strategies and says when to use each.

## Open questions

### Pushing interaction state in (planned, not in the types yet)

Every major chart library lets the host set interaction state: zoom to a range, set a brush, highlight an item (compare ECharts `dispatchAction` and Vega signals). That enables programmatic zoom, linked views, state restored from the URL, and reset buttons outside the chart.

It will be added with the first interactive chart (brush or zoom), so it is designed against a real case. The intended shape:

- A setter, such as `setState(state)`, that applies the state **without emitting events**. Only user actions emit events. This prevents feedback loops where the chart emits, the host stores the value and sends it back, and the chart emits again.
- Events and the setter use **the same state shape**, so the host can store exactly what it received and send it back unchanged.
- The host owns the stored value; the chart only reflects it.

### Decided

- **The root is an `HTMLElement`**: a `<div>` holding `<svg>`, `<canvas>` or both, so canvas rendering and HTML overlays fit without changing the contract (rules 2 and 9).
- **`update` takes options, which replace rather than merge** (rule 4). Size stays in `resize()`.
- **Method names never shadow DOM properties** (rule 13).
- **Adapters compare options by value.** Inline option objects are new on every render, so the React adapter compares them field by field before passing them on.
