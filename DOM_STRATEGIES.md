# DOM strategies

React and D3 both want to control the DOM. React builds elements from components and updates them when state changes; D3 selects elements and changes their attributes directly, often over time with transitions. If both change the same elements, each undoes the other's work.

Every way of combining them answers one question: **who owns which part of the DOM?** This document compares the answers, and says when to use each one.

| Strategy | Status | Code |
|---|---|---|
| [D3 owns the DOM](#d3-owns-the-dom) | **Default.** In use. | `src/dom-strategies/D3OwnsDom.tsx`, `src/charts/` |
| [React renders, D3 computes](#react-renders-d3-computes) | Contrast. Described, no working example. | — |
| [Hybrid](#hybrid) | Contrast. Planned ([#5](https://github.com/goatstone/d3-strategy/issues/5)). | — |
| [Build time](#build-time) | Contrast. A layout file for it exists, `hierarchyLayout.ts`; an example in this repo is planned ([#5](https://github.com/goatstone/d3-strategy/issues/5)). | `src/charts/hierarchy/hierarchyLayout.ts` |

Each strategy's React code is a file in `src/dom-strategies/`, named after the strategy (`D3OwnsDom.tsx`, and later `ReactRenders.tsx`, `Hybrid.tsx`, `BuildTime.tsx`). Shared chart code is in `src/charts/`, shared controls in `src/components/`.

## Comparison

| | D3 owns the DOM | React renders, D3 computes | Hybrid | Build time |
|---|---|---|---|---|
| **Who creates the chart's elements** | D3, inside a root element the chart returns | React, as JSX | React for the marks, D3 for the axes | The site's own components (React, for example), while the site is built; the page ships static SVG |
| **What D3 is used for** | Everything: scales, shapes, joins, axes, transitions | Scales and shapes only (math) | Math, axes and transitions | Layout math only (positions, sizes, link paths), once per build |
| **Transitions** | D3 transitions, from the previous state | Not D3's; CSS or a React animation library | D3 transitions on elements React also renders, which needs care | None (static) |
| **D3 examples carry over** | Yes, after splitting into build-once and per-update parts ([Porting a D3 example](CONTRACT.md#porting-a-d3-example)) | No; marks are rewritten as JSX | Partly (axes, transitions) | The layout does; the drawing is rewritten for the site |
| **Works without React** | Yes: the chart is a plain module; React is one host | No | No | Yes: the output is plain SVG |
| **Needs JavaScript in the browser** | Yes | Yes | Yes | No |
| **Server rendering** | Not directly; reserve the chart's space and draw on the client | Yes | Partly | Yes, it is already rendered |
| **Testing** | Call the chart and check its DOM; one shared conformance suite | Render components and check the output | Both | Call the layout and check its result, with no DOM (`src/tests/hierarchyLayout.test.ts`) |
| **Use it when** | By default, for any chart that updates, animates or is interactive | A few static marks inside React UI, or the page must be server rendered | Rarely; only when marks must be React components and axes or transitions should stay D3 | The data is known before publishing and the chart must work without JavaScript |

## D3 owns the DOM

**The default strategy.** Charts are plain D3 modules that follow the [chart contract](CONTRACT.md). React only hosts them.

### How it works

1. A chart module in `src/charts/` (for example `histogram.ts`) exports a factory. Called with a size and options, it returns a root `<div>` that holds the chart's `<svg>` and carries `update`, `resize` and `destroy` methods. It imports D3 and nothing else (the geo charts also import D3's map companions; see CONTRACT.md rule 1).
2. The React adapter `useChart` (`src/hooks/useChart.ts`) creates the chart once, puts it in a container `<div>`, calls `update(data, options)` when the data or options change, calls `resize()` when the container changes size, and calls `destroy()` on unmount.
3. Inside `update`, D3 joins the new data to the existing elements and transitions them to their new positions. Nothing is cleared or rebuilt, so the chart animates from its previous state.

```tsx
const ref = useChart(histogram, { width: 360, height: 360 }, data, {
  label: "Histogram of 14 values",
});
return <div ref={ref} />;
```

React owns the container `<div>`; the chart owns everything inside it. Neither touches the other's part.

### Where it starts: the D3 documentation's example

The D3 documentation shows the simplest form of this strategy: React renders an element, and an effect hands it to D3 through a ref.

```tsx
const svgRef = useRef<SVGSVGElement>(null);
useEffect(() => {
  select(svgRef.current).append("rect")
    .attr("width", 300).attr("height", 300).attr("fill", "red");
}, []);
return <svg ref={svgRef} width={300} height={300} />;
```

That is enough to draw once, but not for a chart that changes:

- **No update.** New data either does nothing or, if the effect re-runs, appends a second set of elements. Clearing and redrawing on every change (`innerHTML = ""`) avoids the duplicates but loses the previous state, so there is nothing to transition from.
- **No cleanup.** The effect returns nothing, so transitions and timers keep running after unmount, and React StrictMode's double mount draws twice.
- **Tied to React.** The drawing code lives inside the component, so it cannot be reused in another host or tested without React.

The contract fixes each of these: the chart builds its elements once, `update` joins new data to them, `destroy` stops its work, and the chart is a plain module that `useChart` hosts.

### The demo

`src/dom-strategies/D3OwnsDom.tsx` is the whole strategy on the React side: it takes `data`, a chart type and the chart's options as props and hosts the chart through `useChart`. Nothing else in it is specific to D3.

The charts: histogram, box plot, density (a kernel density curve over a tick for each value), beeswarm (a dot per value, pushed apart so none overlap), bar (with each value written at its bar), pie (shown again as a donut, the same chart with its `hole` option set), radial bar (bars around a circle, their length on a radial scale), time series (a line over dates with a symbol at each value), line (the same chart with no symbols), area, calendar heatmap (a square per day, colored by value), force graph, arc diagram (nodes on a line, links as arcs), adjacency matrix, hierarchy map, tidy tree and dendrogram (one chart, its `layout` option set), radial tree, treemap, circle packing, sunburst and icicle. The bar, pie, time series and force graph are ported from the earlier `goatstone/d3-frame`, rewritten as contract charts. The force graph's simulation moves its own elements on every tick; React does not re-render, and `destroy()` stops the simulation. The hierarchy map is a two-sided mind map of a tree: `d3.tree()` places the nodes, `d3.linkHorizontal()` draws the links, every node can be a link with hover text, and below a width set in `chart.css` (a container query) the same tree is shown as nested lists.

`App.tsx` owns the data, the size and the controls, so the same controls can drive any strategy. Three rows of buttons (`ChoiceControl`) choose the chart type, the data set and the size. The data sets, sizes and animation settings are defined in `src/presets.ts`, the chart types in `src/charts/core/registry.ts`.

- Changing the chart type destroys the old chart and creates the new one. If the new chart cannot draw the current data set, the first data set it can draw is selected.
- Changing the data set updates the chart in place, and it transitions to the new values.
- Changing the size calls the chart's `resize()`, so it keeps its elements.
- "Animation ON" (`AnimateControl`) moves every value by a small random step at a fixed interval (both set in `src/presets.ts`; a data set can set its own step), and the chart transitions to the new values.

#### Data shapes

Charts draw different kinds of data: a histogram draws a list of numbers, a bar chart draws named values. The demo keeps each chart paired with data it can draw:

- **Shapes have names.** `src/charts/core/shapes.ts` maps each shape name to its data type: `numbers` is `number[]`, `labelled` is `{ label: string; value: number }[]`, `dated` is `{ date: Date; value: number }[]`, and `graph` is `{ nodes: { id }[]; links: { source; target }[] }`. A new kind of data is a new entry there.
- **Charts and data sets declare their shape.** Each entry in `src/charts/core/registry.ts` names the shape its chart draws, and each data set in `src/presets.ts` names the shape of its data. The types check both: a chart entry whose factory draws a different shape, or a data set whose data does not match its tag, fails to compile.
- **Only fitting data is offered.** The Data buttons show only the data sets with the chart's shape (`src/matching.ts`). Changing to a chart that cannot draw the current data set selects the first one it can, so every chart type stays selectable.
- **The data keeps its tag.** `App` holds the data together with its shape (`ShapedData`), and `D3OwnsDom` checks that the shape is the one the chart draws before passing the data on.
- **Each shape has its own animation.** `jitterShaped` (`src/jitter.ts`) moves the values and keeps everything else: labels and dates stay, so a bar or a point keeps its node. A graph or a tree has no values to move, so `animates` is false for both shapes: choosing the force graph or the hierarchy map turns the animation off and disables its button.

### Trade-offs

- **For:** D3 code from the documentation and Observable carries over; joins, transitions, zoom, brush and force simulations work as designed; the same chart runs in any framework or none; charts are tested without React.
- **Against:** marks are not React components, so React event handlers and context do not reach them (charts report interaction as DOM events instead); rich UI inside the chart, such as a tooltip built from React components, has to be rendered by the host over the chart; no server rendering of the chart itself.

### Files

| File | Role |
|---|---|
| `src/charts/core/contract.ts` | The contract's types |
| `src/charts/<shape>/`: `histogram.ts`, `boxPlot.ts`, `densityChart.ts`, `beeswarm.ts`, `barChart.ts`, `pieChart.ts`, `radialBar.ts`, `timeSeries.ts`, `areaChart.ts`, `calendarHeatmap.ts`, `forceGraph.ts`, `arcDiagram.ts`, `adjacencyMatrix.ts`, `hierarchyMap.ts`, `tidyTree.ts`, `radialTree.ts`, `treemap.ts`, `circlePacking.ts`, `sunburst.ts`, `icicle.ts`; `src/charts/core/` holds what they share (`contract.ts`, `registry.ts`, `shapes.ts`, `labelParts.ts`, `labels.ts`, `motion.ts`, `format.ts`, `tooltip.ts`) | Charts that follow the contract |
| `src/charts/core/format.ts` | Number and date formats for axes and labels, in the `locale` option's language |
| `src/charts/core/shapes.ts` | The data shapes, by name ([Data shapes](#data-shapes)) |
| `src/charts/core/registry.ts` | The list of charts, with labels for the UI and the shape each one draws |
| `src/hooks/useChart.ts` | The React adapter |
| `src/dom-strategies/D3OwnsDom.tsx` | This strategy's component: hosts a chart through `useChart` |
| `src/App.tsx`, `src/components/` | The selected chart, data and size, the animation and the controls, shared by all strategies |
| `src/presets.ts` | The data sets (each tagged with its shape) and sizes to choose from, and the animation settings |
| `src/data/` | The data itself, a file per subject, each with its source |
| `src/matching.ts` | Which data sets each chart can draw |
| `src/jitter.ts` | The animation's data change: moves every value by a small random step, for each shape |
| `src/styles/chart.css` | Chart colors as CSS custom properties |
| `src/tests/chartContract.ts` | The conformance suite every chart runs |
| `src/tests/<chart>.test.ts` | Chart tests, one file per chart |
| `src/tests/options.ts` | Complete chart options for tests |
| `src/tests/matching.test.ts` | Checks that every chart is offered only data of its shape |

## React renders, D3 computes

**A contrast to the default.** React renders every `<rect>`, `<path>` and `<text>` as JSX. D3 is used as a math library: scales (`scaleBand`, `scaleLinear`, `scaleTime`), shape generators (`line`, `arc`, `pie`) and layouts. This is how the earlier `goatstone/d3-frame` repository worked, and how libraries such as visx are built.

```tsx
const x = d3.scaleBand(labels, [0, width]).padding(0.1);
const y = d3.scaleLinear([0, max], [height, 0]);
return (
  <g>
    {data.map((d) => (
      <rect key={d.label} x={x(d.label)} y={y(d.value)}
            width={x.bandwidth()} height={y(0) - y(d.value)} />
    ))}
  </g>
);
```

- **For:** marks are ordinary React elements, so props, keys, event handlers, context and server rendering all work; updates are reconciled by React.
- **Against:** D3 examples must be rewritten as JSX; D3 transitions do not apply; axes usually fall back to D3 owning a `<g>` anyway (d3-frame did exactly this), which makes it a hybrid in practice; force layouts re-render React on every tick.

Use it for a few static marks inside React UI (a sparkline in a table row), or when the chart must be server rendered.

d3-frame chose this strategy for two reasons. **One DOM owner:** if both libraries change the DOM they can conflict, so d3-frame used no D3 selections and let React update everything. **One event system:** React's synthetic events and context carried interaction and global state, instead of D3's `on()`. D3 kept the parts that are not DOM work: scales to map data to pixels, axis generators, and color interpolators to build themes (with JSS for the styles). Its charts read as a higher level of abstraction, `<ChartFrame>` with `<XAxis>`, `<YAxis>` and `<Bars>` children, which is this strategy's main appeal.

In practice the costs showed: its axes were drawn by D3 into a `<g>` anyway, and its force layout set React state on every tick so the whole chart re-rendered. Its charts are ported here as contract charts ([#4](https://github.com/goatstone/d3-strategy/issues/4)), and this repository keeps no working example of the strategy for now; the snippet above shows its shape.

## Hybrid

**A contrast, planned in [#5](https://github.com/goatstone/d3-strategy/issues/5).** React renders the marks; D3 owns the axes (`d3.select(axisRef.current).call(d3.axisBottom(x))`) and runs transitions on elements through refs.

- **For:** marks stay React components while D3 still draws axes and animates.
- **Against:** React and D3 both write to the same elements, so a re-render can overwrite a transition in progress, and the chart is tied to React.

The planned example documents where this works and where the two collide.

## Build time

**A contrast.** The other strategies answer *who* owns the DOM; this one answers *when* the chart is drawn.

- **Runtime:** the chart runs in the visitor's browser on every page load. The page ships D3 and the chart code; the chart draws into the real DOM and can update, animate and respond to the user. Every chart in this repo's demo works this way, the hierarchy map included.
- **Build time:** the work is done once, in Node, while the site is built (for example a Next.js static export). The result is written into the HTML as plain SVG. The data is fixed until the next build.

So build time combines with an answer to *who*: a layout file drawn by the site's own components is [React renders, D3 computes](#react-renders-d3-computes) run at build time, which is how that strategy meets "the chart must be server rendered". The plan in [#5](https://github.com/goatstone/d3-strategy/issues/5), a whole contract chart run in jsdom, would be [D3 owns the DOM](#d3-owns-the-dom) run at build time. The comparison table above describes the first, which this repo's layout file supports.

In practice: the layout is computed before publishing (for example a tree with `d3-hierarchy`) and the page ships static SVG with real links. No D3 and no JavaScript run in the browser. A site can do this with this repo's `src/charts/hierarchy/hierarchyLayout.ts`, the same layout the hierarchy map chart uses: the site copies the file and draws the SVG from its result (see [Add a chart to an existing project at build time](START_NEW_PROJECT.md#add-a-chart-to-an-existing-project-at-build-time)).

- **For:** works without JavaScript; fast; links and text are real HTML, so they can be indexed and followed.
- **Against:** the data must be known before publishing; no animation or interaction beyond links and CSS.

One layout serves both times. `hierarchyMap.ts` calls `hierarchyLayout()` in the browser and draws the result with D3; a site can call the same function in Node and draw the result with React server components. This is why the layout takes a `measure` function instead of measuring text itself: at build time there is no page to measure in, so a site passes widths from its font's metrics, and the demo passes an estimate (CONTRACT.md rule 10).

A layout file shares only the layout: the site writes its own drawing code. The example planned in [#5](https://github.com/goatstone/d3-strategy/issues/5) tries sharing the drawing too, by running a whole contract chart in Node with jsdom, so the same chart code serves both live and build-time output.

## How to choose

1. **Start with D3 owns the DOM.** It is the default for any chart that updates, animates or responds to the user, and the chart is not tied to a framework.
2. **For standard charts with no updates**, also consider Observable Plot (evaluated in [#12](https://github.com/goatstone/d3-strategy/issues/12)).
3. **Choose React renders, D3 computes** for a few static marks that are part of React UI, or when the chart must be server rendered.
4. **Choose build time** when the data is fixed at publishing time and the chart must work without JavaScript.
5. **Avoid hybrid** unless marks must be React components and axes or transitions must stay in D3.

See also: [CONTRACT.md](CONTRACT.md) for how a chart is written, and [EXISTING_LIBRARIES.md](EXISTING_LIBRARIES.md) for how other libraries handle the same problems.
