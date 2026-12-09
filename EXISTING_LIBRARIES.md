# Existing libraries

How other chart libraries and D3 projects handle the problems this repository addresses, and what that means for the [chart contract](CONTRACT.md).

Last reviewed: December 2026.

## The major chart libraries share the contract's lifecycle

| Library | Create | Update | Resize | Destroy | Events |
|---|---|---|---|---|---|
| Apache ECharts | `echarts.init(el)` | `setOption(option)` | `resize()` | `dispose()` | `chart.on(name, fn)` |
| Chart.js | `new Chart(el, config)` | change `chart.data`, then `update()` | `resize()`, or automatic | `destroy()` | callbacks in the config |
| Plotly.js | `Plotly.newPlot(el, ...)` | `Plotly.react(el, ...)` | `Plotly.Plots.resize(el)` | `Plotly.purge(el)` | `el.on("plotly_click", fn)` |
| Vega / vega-embed | `await embed(el, spec)` | `view.data(name, values).run()` | autosize | `result.finalize()` | `view.addSignalListener(...)` |
| Highcharts | `Highcharts.chart(el, options)` | `chart.update(options)`, `series.setData()` | `setSize()`, `reflow()` | `destroy()` | callbacks in the options |
| uPlot | `new uPlot(opts, data, el)` | `setData(data)` | `setSize(size)` | `destroy()` | hooks in the options |
| **This repository** | `factory({ width, height, ...options })` | `update(data, options?)` | `resize(size)` (optional) | `destroy()` | `CustomEvent` on the root |

### Why they converge

The libraries did not copy each other. Any stateful, imperative component placed in a page it does not control has the same needs:

- **Mount**: the host provides an element.
- **Update**: the host's data changes, and rebuilding from scratch is too slow or loses state.
- **Resize**: containers change size, and canvas and WebGL charts need their size in pixels.
- **Teardown**: listeners, animation frames, timers and WebGL contexts leak otherwise. Browsers limit WebGL contexts per page, so destroying is required.
- **Events**: the host needs to know what the user did.

Map libraries (Leaflet, Mapbox GL), code editors (CodeMirror, Monaco) and video players have the same shape. React's documentation uses the same pattern for wrapping a non-React map widget in an effect.

So the convergence confirms the contract's **lifecycle**. It says nothing about this repository's other claim, that charts are written as plain D3 code, so examples from the D3 documentation and Observable carry over with a mechanical restructuring. All the libraries above are driven by configuration objects, not code.

## Where they differ

These are the design choices the contract has to make.

### What `update` takes

| Style | Examples | Trade-off |
|---|---|---|
| Whole configuration, merged | ECharts `setOption`, which merges by default; `notMerge: true` replaces everything and `replaceMerge` rebuilds named component types | Convenient, but merging is a known source of bugs. The vue-echarts wrapper falls back to `notMerge: true` for changes that merging cannot handle. |
| Whole configuration, diffed | `Plotly.react`, Highcharts `chart.update` | Declarative, so it fits React. Diffing has a cost. |
| Mutate, then update | Chart.js | Simple, but the chart and the host share mutable objects. |
| Data only | uPlot `setData` | Simplest and fastest. Options are fixed when the chart is created. |
| Data, plus options that replace | This repository's `update(data, options?)` | Options can change without recreating the chart, and nothing is merged: fields left out return to their defaults. |

Most of the libraries update data and configuration together. This repository does too, but replaces options instead of merging them, so a field the host removes cannot stay set inside the chart.

### Who notices a resize

Chart.js can watch its container itself. ECharts needs `resize()` to be called, and its framework wrappers add automatic resizing. This repository follows ECharts: the chart never measures the page, and the React adapter calls `resize()` from a `ResizeObserver`. That keeps charts testable and usable without browser APIs, while the adapter provides the convenience.

### State going in

Every major library lets the host push interaction state into the chart: ECharts `dispatchAction` (highlight, zoom), Vega `view.signal(name, value)`, Plotly `relayout` (zoom ranges). The contract has no equivalent yet.

### How events go out

Most libraries use their own emitters (`chart.on(...)`) or callbacks in the configuration, partly because canvas marks have no DOM nodes to dispatch from. This repository dispatches standard `CustomEvent`s on the root element. They bubble, every framework can listen to them, and React 19 supports them on custom elements.

### Synchronous or asynchronous creation

vega-embed returns a Promise, so its wrappers must handle a component that unmounts before the chart is ready. The contract's synchronous factory avoids that class of bugs.

### A separate instance or the element itself

ECharts and Chart.js return an instance object. Plotly keeps its state on the `<div>`, and this repository attaches the methods to the chart's root `<div>`, so the element is the handle. Nothing extra has to be tracked, but method names must never shadow DOM properties.

### What the framework wrappers show

`echarts-for-react`, `vue-echarts`, `react-chartjs-2` and `react-plotly.js` are each a thin layer over the lifecycle, which supports this repository's thin-adapter approach. Their common pitfall is that option objects written inline are new on every render, so a wrapper either recreates the chart too often or compares options deeply. This repository's React adapter compares options field by field and passes them to `update` only when a value changed.

## D3 projects to review

### Framework-agnostic, like this repository

- **[Observable Plot](https://github.com/observablehq/plot)**, from the D3 team. `Plot.plot({...})` returns a DOM node and works in any framework. Standard charts (histogram, line, bar, scatter) take a few lines. It has no update method: the host replaces the node, so there are no transitions. Its `render` transform allows custom D3 code inside a Plot chart. Actively maintained.
- **Mike Bostock, ["Towards Reusable Charts"](https://bost.ocks.org/mike/chart/) (2012).** The original pattern of D3 charts as closures with getter and setter methods.
- **[Britecharts](https://github.com/britecharts/britecharts).** A library of reusable D3 charts with a React wrapper, close to this repository's goal. Started at Eventbrite; now maintained in the `britecharts` organization and active.
- **[d3fc](https://github.com/d3fc/d3fc).** D3 components, web components (`d3fc-canvas`, `d3fc-svg`) and WebGL series. The best reference for canvas and WebGL rendering inside the D3 style. Last updated September 2024.
- **[Observable Framework](https://github.com/observablehq/framework).** A static site generator with build-time data loaders. Relevant to rendering charts at build time.

### The opposite approach: the framework renders, D3 does the math

- **[visx](https://github.com/airbnb/visx)** (Airbnb). React components built on D3 scales and shapes. The mature form of what the earlier `d3-frame` repository did. Actively maintained.
- **[LayerCake](https://github.com/mhkeller/layercake)** (Svelte). A layout framework with shared scales that each chart layer uses. A good model for a shared kit of margins, scales and axes. Actively maintained.
- **Amelia Wattenberger's writing on React and D3.** The best-known explanation of letting React render SVG.

## What this repository takes from them

- **Keep:** create, update, resize and destroy, with destroy required; synchronous creation; the host deciding when the size changes; DOM `CustomEvent`s; the element as the handle.
- **Adopted:** the root is an `HTMLElement`, so canvas and HTML overlays fit; `update` takes options, which replace rather than merge; method names never shadow DOM properties.
- **Planned:** a way to push interaction state in, added with the first interactive chart (see [CONTRACT.md](CONTRACT.md#open-questions)).
- **Use Observable Plot** for standard charts, and the contract for custom charts that need joins, transitions or interaction.
- **Try web components** as the framework boundary. A `<d3-chart>` element could replace per-framework adapters now that React 19 supports custom elements.
