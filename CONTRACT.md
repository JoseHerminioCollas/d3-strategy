# The chart contract (draft)

> Status: draft. The charts in `src/graphs` do not follow this contract yet; converting them is the next step.

## Why

D3 is a DOM library. Its strongest features (data joins, transitions, zoom, brush, drag, force simulations) work by owning and mutating real DOM nodes. This repository lets D3 own its part of the DOM and keeps the D3 code free of any framework, so that:

- Examples from the D3 documentation and Observable can be pasted in almost unchanged.
- Chart code outlives frameworks. The same chart runs in React, Vue, Svelte, plain HTML, an Observable notebook, or Node with jsdom.
- Charts are tested by calling a function and checking the DOM, with no framework render harness.
- D3 joins and transitions work natively, because nodes are updated in place, not rebuilt.

The framework's only job is to give the chart a place in the page, pass it data, and clean it up. That job is done by a thin adapter, one per framework.

## The contract at a glance

A chart is a **factory function**. The host calls it once and gets back an `<svg>` element that carries the chart's methods. The element is both the thing the host puts in the page and the handle it uses to control the chart.

| Step | Called by | When | What the chart does |
|---|---|---|---|
| **Create**: `factory(options)` | Host | Once, when the chart is needed | Builds the static structure (axis groups, mark groups) and returns a detached `<svg>`. Draws no data. |
| **Mount** | Host | Right after create | Nothing. The host appends the element wherever it likes. |
| **Update**: `chart.update(data)` | Host | Whenever the data changes | Joins the data to existing nodes and transitions them to their new state. Never rebuilds. |
| **Resize**: `chart.resize(size)` (optional) | Host | When the container's size changes | Re-lays out existing nodes for the new size, without animating. |
| **Events**: `chart:<name>` | Chart | When the user interacts | Dispatches a bubbling `CustomEvent` on its root. The host listens with `addEventListener`. |
| **Destroy**: `chart.destroy()` | Host | Before the element is thrown away | Stops transitions, timers and simulations. Later calls do nothing. The host removes the element. |

In plain JavaScript the whole lifecycle is five lines:

```js
const chart = histogram({ width: 360, height: 360 }); // create
container.append(chart);                              // mount
chart.update(data);                                   // update, as often as needed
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
| **This contract** | `factory(options)` | `update(data)` | `resize(size)` | `destroy()` | `CustomEvent` on the root |

Where this contract makes a different choice from most of them:

- **Charts are D3 code, not configuration.** The libraries above are driven by option objects. Here a chart is ordinary D3, so examples from the D3 documentation and Observable carry over. The shared lifecycle confirms the contract's shape; it does not cover this part, which is this repository's own claim.
- **The element is the handle.** ECharts and Chart.js return a separate instance object. Here the methods live on the `<svg>` itself (Plotly does something similar with its `<div>`), so there is nothing extra to keep track of. Method names must therefore never shadow DOM properties.
- **Events are standard DOM events.** Most libraries use their own emitters or callbacks. `CustomEvent`s bubble and work with every framework's normal event handling.
- **Creation is synchronous.** vega-embed returns a Promise, so its wrappers must handle a component that disappears before the chart is ready. A synchronous factory avoids that.
- **`update` takes data only.** Most libraries update data and configuration together, and ECharts merges new options into old ones by default. Whether `update` should also take options is listed under [Open questions](#open-questions).
- **The host decides when the size changed**, as with ECharts. Chart.js can watch its container itself. Keeping measurement in the host keeps charts testable without a browser; the React adapter adds the `ResizeObserver` so users still get automatic resizing.

[EXISTING_LIBRARIES.md](EXISTING_LIBRARIES.md) covers these differences in more depth, along with D3 projects worth reviewing.

## The interface

```ts
// src/graphs/contract.ts
export type ChartSize = {
  width: number;
  height: number;
};

export type ChartOptions = ChartSize & {
  margin?: number;
  /** Transition length in ms. 0 applies every change synchronously. */
  duration?: number;
  /** Accessible name for the chart. */
  label?: string;
};

export type ChartElement<D> = SVGSVGElement & {
  /** Render `data`. Safe to call any number of times. */
  update(data: D): void;
  /** Optional. Re-layout for a new size, keeping the current data. */
  resize?(size: ChartSize): void;
  /** Stop all work the chart started. The host removes the node. */
  destroy(): void;
};

export type ChartFactory<D, O extends ChartOptions = ChartOptions> = (
  options: O,
) => ChartElement<D>;
```

## Rules

1. **No framework imports.** A chart module imports D3 and nothing else: no hooks, no JSX, no store.
2. **Create once.** The factory builds the static structure (frame, axis groups, mark groups) and returns a detached `<svg>` node. It does not draw data.
3. **Update in place.** `update(data)` uses data joins (`selection.join`) on existing nodes and may animate with transitions. It never clears and rebuilds the chart. Calling it again with the same data changes nothing. It handles empty data without throwing.
4. **Stay inside the root.** Every selection starts from the chart's own root node. No `d3.select("body")`, no document-wide ids, so several instances can share a page.
5. **The host owns application state.** The chart renders `(options, data)`. It may keep short-lived UI state of its own, such as hover or an in-flight transition, and nothing more.
6. **Events go out as DOM events.** User interaction is reported by dispatching a `CustomEvent` named `chart:<name>` on the root node, with `bubbles: true` and the payload in `detail`. Charts never receive framework callbacks.
7. **`destroy()` stops everything.** It interrupts transitions, stops timers and force simulations, and removes listeners the chart added outside its own nodes. After `destroy()`, `update()` and `resize()` do nothing.
8. **Styling comes from CSS.** Marks get class names and use `currentcolor`; colors and sizes come from stylesheets and CSS custom properties, not inline values. Theming works the same in every host.
9. **Size comes from the host.** The chart sets `viewBox` from `width` and `height`, so by default it scales with its container like an image. A chart whose layout should change with its size (tick count, label placement, margins in pixels) implements `resize(size)`, which re-lays out the existing nodes and redraws the current data without animating. The chart never measures the page; the host decides when the size has changed, for example with a `ResizeObserver`.
10. **Accessible by default.** The root gets `role="img"` and an `aria-label` from `label`.
11. **Testable.** `duration: 0` makes `update()` apply final attributes synchronously, so tests can check them right away. Anything random or time-based can be passed in through options.

## A chart that follows the contract

```ts
// src/graphs/histogram.ts
import * as d3 from "d3";
import type { ChartFactory } from "./contract";

const histogram: ChartFactory<number[]> = ({
  width,
  height,
  margin = 30,
  duration = 750,
  label = "Histogram",
}) => {
  const svg = d3
    .create("svg")
    .attr("role", "img")
    .attr("aria-label", label);

  const x = d3.scaleLinear();
  const y = d3.scaleLinear();

  const bars = svg.append("g").attr("class", "bins");
  const xAxis = svg.append("g");
  const yAxis = svg.append("g");

  let destroyed = false;
  let current: number[] = [];

  // Everything that depends on size lives here, so resize() can reuse it.
  function layout(size: { width: number; height: number }) {
    svg.attr("viewBox", [0, 0, size.width, size.height]);
    x.range([margin, size.width - margin]);
    y.range([size.height - margin, margin]);
    xAxis.attr("transform", `translate(0,${size.height - margin})`);
    yAxis.attr("transform", `translate(${margin},0)`);
  }
  layout({ width, height });

  function render(data: number[], animated: boolean) {
    current = data;
    // Animate when allowed and duration > 0; otherwise apply immediately (rule 11).
    // Transition and Selection share attr() and call(), so one code path serves both.
    // D3's Selection type is invariant in its parameters, so `any` is the only bound
    // that accepts every selection here.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const animate = <S extends d3.Selection<any, any, any, any>>(s: S): S =>
      (animated && duration > 0
        ? s.transition().duration(duration)
        : s) as unknown as S;

    const bins = d3.bin().thresholds(5)(data);
    x.domain([bins[0]?.x0 ?? 0, bins[bins.length - 1]?.x1 ?? 1]);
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
      .attr("x", (d) => x(d.x0!) + 1)
      .attr("width", (d) => Math.max(0, x(d.x1!) - x(d.x0!) - 1))
      .attr("y", (d) => y(d.length))
      .attr("height", (d) => y(0) - y(d.length));

    animate(xAxis).call(d3.axisBottom(x));
    animate(yAxis).call(d3.axisLeft(y));
  }

  function update(data: number[]) {
    if (!destroyed) render(data, true);
  }

  function resize(size: { width: number; height: number }) {
    if (destroyed) return;
    svg.selectAll("*").interrupt();
    layout(size);
    render(current, false);
  }

  function destroy() {
    destroyed = true;
    svg.selectAll("*").interrupt();
  }

  return Object.assign(svg.node()!, { update, resize, destroy });
};

export default histogram;
```

## Hosts

The same chart in plain HTML:

```js
const chart = histogram({ width: 360, height: 360 });
document.querySelector("#app").append(chart);
chart.update([1, 2, 2, 3, 8]);
chart.addEventListener("chart:select", (e) => console.log(e.detail));
```

The React adapter. This is the only React-specific code a chart needs:

```tsx
// src/adapters/react/useChart.ts
import { useEffect, useRef } from "react";
import type { ChartElement, ChartFactory, ChartOptions } from "@graphs/contract";

export function useChart<D, O extends ChartOptions>(
  factory: ChartFactory<D, O>,
  options: O,
  data: D,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartElement<D> | null>(null);

  // Create the chart once per factory. Options are read at creation time.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = factory(options);
    chartRef.current = chart;
    container.replaceChildren(chart);

    // Tell the chart when its container changes width, keeping the aspect ratio.
    // Charts without resize() simply scale through their viewBox.
    let observer: ResizeObserver | undefined;
    if (chart.resize && typeof ResizeObserver !== "undefined") {
      const aspect = options.height / options.width;
      observer = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width;
        if (width > 0) chart.resize?.({ width, height: width * aspect });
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

  // Push data in. `factory` is listed so a new chart gets the current data.
  useEffect(() => {
    chartRef.current?.update(data);
  }, [factory, data]);

  return containerRef;
}
```

```tsx
const ref = useChart(chartType === "line" ? lineChart : histogram, svgDimensions, data);
return <div ref={ref} />;
```

Effects run in order, so on mount (and after a chart type change) the chart is created before it receives data. React StrictMode's double mount calls `destroy()` and creates a fresh chart, which the contract makes safe. The adapter watches the container with a `ResizeObserver` and calls `resize()` when the chart has one; the observer is disconnected in the same cleanup. Chart events bubble, so the host can listen on the container with `addEventListener("chart:select", ...)`.

## Tests

These tests are specific to the histogram. Every chart also runs the shared conformance suite described in [Checking that a chart follows the contract](#checking-that-a-chart-follows-the-contract).

```ts
import histogram from "@graphs/histogram";

test("draws one bar per bin and updates in place", () => {
  const chart = histogram({ width: 300, height: 300, duration: 0 });
  chart.update([1, 2, 2, 3, 8]);
  const first = chart.querySelectorAll("rect.bin");
  expect(first.length).toBeGreaterThan(0);

  chart.update([1, 2, 2, 3, 9]);
  expect(chart.querySelector("rect.bin")).toBe(first[0]); // same node, not rebuilt
});

test("resize keeps the bars and redraws them at the new size", () => {
  const chart = histogram({ width: 300, height: 300, duration: 0 });
  chart.update([1, 2, 2, 3, 8]);
  const bar = chart.querySelector("rect.bin")!;
  const before = Number(bar.getAttribute("width"));

  chart.resize?.({ width: 600, height: 300 });
  expect(chart.querySelector("rect.bin")).toBe(bar);
  expect(Number(bar.getAttribute("width"))).toBeGreaterThan(before);
});

test("handles empty data", () => {
  const chart = histogram({ width: 300, height: 300, duration: 0 });
  expect(() => chart.update([])).not.toThrow();
});
```

## Checking that a chart follows the contract

A chart follows the contract when it passes three checks. Each one covers the rules the others cannot.

| Check | Covers | When it runs |
|---|---|---|
| **Types** (`ChartFactory` in `contract.ts`) | The shape: options in, a `<svg>` with `update`, `resize` and `destroy` out, and the data type | `tsc`, in the editor and the build |
| **Lint rule** | Rule 1 (imports), rule 4 (page-wide selections), rule 9 (reading the page) | `eslint`, in the editor and CI |
| **Conformance tests** | Rules 2, 3, 4, 7, 9 and 10 at runtime | `vitest`, in CI |

### Lint rule

Add this block to `eslint.config.js`, inside the `tseslint.config(...)` call. It applies only to chart modules.

```js
// Chart modules: CONTRACT.md rules 1, 4 and 9
{
  files: ["src/graphs/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            // Anything except d3, d3-* packages, relative paths and @graphs/*
            regex: "^(?!d3$|d3-|\\.\\.?/|@graphs/)",
            message: "Chart modules import only D3 and other chart modules (CONTRACT.md rule 1).",
          },
        ],
      },
    ],
    "no-restricted-globals": [
      "error",
      { name: "document", message: "Select from the chart's root, not the document (rule 4)." },
      { name: "window", message: "Charts get their size from the host, not the page (rule 9)." },
    ],
    "no-restricted-syntax": [
      "error",
      {
        selector:
          "CallExpression[callee.object.name='d3'][callee.property.name=/^select(All)?$/][arguments.0.type='Literal']",
        message: "d3.select(\"...\") searches the whole page. Select from the chart's root (rule 4).",
      },
      {
        selector: "CallExpression[callee.name=/^select(All)?$/][arguments.0.type='Literal']",
        message: "select(\"...\") searches the whole page. Select from the chart's root (rule 4).",
      },
    ],
  },
},
```

The import rule allows `d3`, `d3-*` packages, relative paths and other chart modules, and blocks everything else, including `react`. Calls on a selection, such as `svg.selectAll("rect")`, are allowed; only page-wide `d3.select("...")` and `select("...")` are blocked. Tested with ESLint 9.20.

### Conformance tests

One shared suite checks the behavior that types and lint cannot. Every chart's test file calls it once.

```ts
// src/tests/chartContract.ts
import { describe, expect, test } from "vitest";
import type { ChartFactory, ChartOptions } from "@graphs/contract";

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
 * Every chart module calls this once from its test file.
 */
export function describeChartContract<D, O extends ChartOptions>(
  name: string,
  factory: ChartFactory<D, O>,
  fixture: ContractFixture<D>,
  extraOptions?: Omit<O, keyof ChartOptions>,
) {
  const make = () =>
    factory({ ...size, ...extraOptions, duration: 0 } as O);

  describe(`${name} follows the chart contract`, () => {
    test("returns a detached <svg> with update and destroy", () => {
      const chart = make();
      expect(chart).toBeInstanceOf(SVGSVGElement);
      expect(chart.isConnected).toBe(false);
      expect(typeof chart.update).toBe("function");
      expect(typeof chart.destroy).toBe("function");
    });

    test("sets its viewBox from width and height (rule 9)", () => {
      expect(viewBoxOf(make())).toEqual([0, 0, size.width, size.height]);
    });

    test("is labelled for screen readers (rule 10)", () => {
      const chart = make();
      expect(chart.getAttribute("role")).toBe("img");
      expect(chart.getAttribute("aria-label")).toBeTruthy();
    });

    test("does not draw data until update() (rule 2)", () => {
      expect(make().querySelectorAll(fixture.marks)).toHaveLength(0);
    });

    test("draws marks on update()", () => {
      const chart = make();
      chart.update(fixture.data);
      expect(chart.querySelectorAll(fixture.marks).length).toBeGreaterThan(0);
    });

    test("updates in place, reusing structure and marks (rules 2, 3)", () => {
      const chart = make();
      const structure = Array.from(chart.children);
      chart.update(fixture.data);
      const marks = Array.from(chart.querySelectorAll(fixture.marks));
      chart.update(fixture.changed);
      const after = Array.from(chart.querySelectorAll(fixture.marks));
      expect(after, "fixture.changed must draw as many marks as fixture.data")
        .toHaveLength(marks.length);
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

    test("touches nothing outside its root (rule 4)", () => {
      const head = document.head.innerHTML;
      const body = document.body.innerHTML;
      const chart = make();
      chart.update(fixture.data);
      chart.update(fixture.changed);
      expect(document.head.innerHTML).toBe(head);
      expect(document.body.innerHTML).toBe(body);
    });

    test("instances do not affect each other (rule 4)", () => {
      const host = document.createElement("div");
      document.body.append(host);
      const a = make();
      const b = make();
      host.append(a, b);
      a.update(fixture.data);
      const snapshot = a.outerHTML;
      b.update(fixture.changed);
      b.destroy();
      expect(a.outerHTML).toBe(snapshot);
      host.remove();
    });

    test("does nothing after destroy() (rule 7)", () => {
      const chart = make();
      chart.update(fixture.data);
      chart.destroy();
      const snapshot = chart.outerHTML;
      const marks = Array.from(chart.querySelectorAll(fixture.marks));
      chart.update(fixture.changed);
      chart.resize?.({ width: size.width * 2, height: size.height });
      expect(chart.outerHTML).toBe(snapshot);
      const after = Array.from(chart.querySelectorAll(fixture.marks));
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("resize() re-lays out and keeps the marks (rule 9)", (ctx) => {
      const chart = make();
      if (!chart.resize) return ctx.skip();
      chart.update(fixture.data);
      const marks = Array.from(chart.querySelectorAll(fixture.marks));
      chart.resize({ width: size.width * 2, height: size.height });
      expect(viewBoxOf(chart)).toEqual([0, 0, size.width * 2, size.height]);
      const after = Array.from(chart.querySelectorAll(fixture.marks));
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
      expect(after).toHaveLength(marks.length);
    });
  });
}
```

A chart's test file:

```ts
// src/tests/histogram.test.ts
import histogram from "@graphs/histogram";
import { describeChartContract } from "./chartContract";

describeChartContract("histogram", histogram, {
  data: [1, 2, 2, 3, 8],
  changed: [1, 3, 3, 3, 8],
  empty: [],
  marks: "rect.bin",
});
```

The fixture's `changed` data must draw the same number of marks as `data`, so the suite can check that every mark is reused. If it does not, the test fails with a message saying so. For a histogram, keeping the same minimum and maximum keeps the same bins.

Chart-specific tests (scales, labels, edge cases in the data) go in the same file, after the contract suite.

### What still needs review

Some rules cannot be checked automatically and remain a code review item:

- **Rule 6, events.** The suite cannot trigger interaction generically. Each interactive chart tests its own `chart:<name>` events.
- **Rule 7, stopping work.** jsdom cannot show that transitions, timers or force simulations stopped. The suite checks that nothing changes after `destroy()`; a chart with a simulation adds a test that its tick handler no longer runs.
- **Rule 8, styling.** Inline colors are not detected.
- **Rule 11, determinism.** Passing randomness and time in through options is a design choice the suite cannot see.

## When not to use this pattern

If a chart is a few static marks with no animation or interaction (a sparkline in a table row, say), or the page must be fully server rendered, letting the framework render the SVG and using D3 only for scales and shapes is simpler. In that style D3 is a math library. It is the exception here, not the default.

## Open questions

Comparing this contract with existing chart libraries (see [EXISTING_LIBRARIES.md](EXISTING_LIBRARIES.md)) raised these changes. None of them are applied yet.

1. **Make the root an `HTMLElement`.** A container (`<div>` or `<figure>`) holding the SVG or canvas allows canvas and WebGL rendering and HTML overlays such as tooltips and legends.
2. **Let `update` take options as well as data.** Most libraries update data and configuration together. Avoid merging by default; it is a known source of bugs.
3. **Add a way to push interaction state in.** Zoom ranges, brush extents and selections set by the host (compare ECharts `dispatchAction` and Vega signals). Decide whether the host or the chart owns that state.
4. **Never shadow DOM properties.** Methods are attached to the element, so names like `remove`, `title` or `hidden` are not allowed. `update`, `resize` and `destroy` are safe.
5. **Document option changes in adapters.** The React hook reads options only at creation. If `update` accepts options, the adapter must decide how to compare them, since inline option objects are new on every render.
