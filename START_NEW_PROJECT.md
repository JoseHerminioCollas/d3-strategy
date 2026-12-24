# Starting a new project or adding to an existing project from this repo

This repository is meant to be the starting point for new D3 projects. Starting a real project from it is how that is being tested, so expect the steps below to change.

## A new project

Use the whole repository, with fresh git history. Either:

- On GitHub, click **Use this template** on this repository's page. This creates a new repository with the same files and no shared history.
- Or copy the files without git history: `npx degit goatstone/d3-strategy my-chart-project`.

Don't fork it: a fork stays linked to this repository and is meant for contributing back.

Then remove the demo parts you don't need:

| Demo only                                                                                                                                                  | Keep                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `src/App.tsx`, `src/components/`, `src/presets.ts`, `src/data/`, `src/matching.ts`, `src/jitter.ts`                                                                     | `src/charts/core/contract.ts`, `src/hooks/useChart.ts` |
| `src/tests/App.test.tsx`, `src/tests/matching.test.ts`, `src/tests/jitter.test.ts`                                                                         | `src/tests/chartContract.ts` and the chart tests  |
| `src/charts/core/registry.ts` and `src/charts/core/shapes.ts`, if the project has one chart (keep `shapes.ts` with the hierarchy map or its layout, which import it) | `src/styles/chart.css`                            |

## Add a chart to an existing project

A chart's work is divided into layout and drawing. The layout turns data into positions, sizes and paths, with no DOM, so the same code runs at runtime, in the browser, and at build time, in Node. The drawing turns that result into elements, and depends on when it runs: D3 draws in the browser, and a site's framework (React, for example) draws while the site is built. This separation is what lets a site copy the layout file unchanged into a build-time framework and write only its own drawing.

A chart can be drawn at one of two times. At **runtime** it is drawn in the visitor's browser on every page load: the page ships D3 and the chart code, and the chart can update, animate and respond to the user. On a server-rendered page, such as a Next.js page, the chart's space is reserved and the chart draws on the client. At **build time** it is drawn once, in Node, while the site is built: the page ships plain SVG with real links, needs no JavaScript, and its data is fixed until the next build. [Build time](DOM_STRATEGIES.md#build-time) compares the two.

### Add a chart to an existing project at runtime

1. **Add a placeholder for the chart.** Make the page or component where the chart will go, with its route, title and text, and an empty element sized for the chart. Check that it loads, links and builds before any chart code goes in; each later step then adds one piece to a page that already works.
2. **Copy the core files.** They import only D3, React (the adapter) and Vitest (the tests), plus the chart's own helper files named in the last row:

| File                                                                                             | Role                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/charts/core/contract.ts`                                                                         | The contract's types                                                                                                                                                                                                                                                           |
| `src/hooks/useChart.ts`                                                                          | The React adapter                                                                                                                                                                                                                                                              |
| `src/tests/chartContract.ts`                                                                     | The conformance suite every chart runs                                                                                                                                                                                                                                         |
| `src/styles/chart.css`                                                                           | Chart colors as CSS custom properties                                                                                                                                                                                                                                          |
| `src/charts/numbers/histogram.ts` with `src/charts/core/format.ts`, or another chart in `src/charts/` | A chart to use as a pattern. Copy the files it imports with it: `format.ts` for the histogram, line chart and time series; `shapes.ts` for the bar chart (which needs `format.ts` too), pie chart and force graph; `hierarchyLayout.ts` and `shapes.ts` for the hierarchy map. |

3. **Install D3 and the test tools:** `npm install d3` and `npm install -D @types/d3 vitest jsdom`.
4. **Add the `@charts` alias.** `useChart.ts` and `chartContract.ts` import `@charts/core/contract`. Add it in both `vite.config.ts` (`resolve.alias`) and `tsconfig.json` (`paths`), as this repo does, or change the imports to relative paths. With the alias only in Vite, `tsc` fails.
5. **Set up Vitest** as in this repo's `vite.config.ts`: `test: { globals: true, environment: "jsdom" }`, and add `"vitest/globals"` to `types` in `tsconfig.json`. The conformance suite creates elements with `document`, so it needs jsdom.
6. **Write a test for each chart.** `src/tests/histogram.test.ts` is the pattern, but it imports `./options`, which depends on this repo's chart registry; write the options in the test instead. Charts hold no defaults (CONTRACT.md rule 4), so pass every option, for example `{ margin: 30, duration: 0, label: "Histogram", thresholds: 5 }`.
7. **Import `chart.css`** once in the app (this repo does it in `src/App.tsx`). Charts draw a `.chart` element and take their colors from its custom properties.
8. **Get the data ready and pass it in.** Each chart takes one data shape and knows nothing about the app: the histogram and line chart take `number[]`, the others the types in `shapes.ts` (`LabelledValue[]`, `DatedValue[]`, `Graph`, `TreeNode`). The app's own code turns its API results, files or state into that shape, and chooses the labels. Then it shows the chart with `const ref = useChart(histogram, { width: 600, height: 300 }, data, options)` on a `<div ref={ref} />`. To update the chart, pass a new array or object: `useChart` compares data by reference, so a change made in place is not drawn.
9. **Write each chart** as described in [CONTRACT.md](CONTRACT.md), and port D3 examples with [Porting a D3 example](CONTRACT.md#porting-a-d3-example).

### Add a chart to an existing project at build time

Steps:

1. **Add a placeholder for the chart.** Make the page where the chart will go, with its route, title, description and text, and no chart yet. Check that it loads, links and builds (a static export included) before any layout code goes in; each later step then adds one piece to a page that already works.
2. **Get the data ready.** The layout takes only its data shape and knows nothing about the site. The shapes are types in `src/charts/core/shapes.ts`, which imports nothing: copy it into the site now, without changes, for the type. For the hierarchy map the shape is a `TreeNode` (`name`, and optionally `href`, `description` and `children`). The site's own code turns its content, files or database into that shape first, before any D3 runs: it chooses the labels, the links and the hover text. Build this and check it before going further.

A chart can keep its layout in a file of its own: the positions, sizes and link paths, computed with no DOM. A site that renders its pages at build time, such as a Next.js static export, can copy only that file. It computes the layout while building, and the site's own components (React, for example) draw static SVG from the result, so the page works without JavaScript. The demo's chart calls the same layout at runtime, in the browser, and draws it with D3; [Build time](DOM_STRATEGIES.md#build-time) explains the difference and why the layout takes a `measure` function.

Only the hierarchy map has a layout file so far. Every other chart in `src/charts/` computes its layout and draws it in one file, so to use one at build time, split its layout into a file of its own in this repo first, following the rules below, as [#26](https://github.com/goatstone/d3-strategy/issues/26) did for the hierarchy map. The steps are the same for any layout file; the hierarchy map's names are given as the example.

| Layout file                               | Role                                                                                                                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/charts/hierarchy/hierarchyLayout.ts` | The hierarchy map's layout: `hierarchyLayout(tree, options)` returns the root, each of the root's children with the nodes under it and a hover box, and the map's bounds. It lays out a tree of any depth. It needs only `d3-hierarchy` and `d3-shape`. |

3. **Copy the layout file** into the site next to `shapes.ts` (copied in step 2), and change its `@charts/core/shapes` import to `./shapes`. For the hierarchy map: `src/charts/hierarchy/hierarchyLayout.ts`.
4. **Install the D3 modules** the layout file imports. For the hierarchy map: `npm install d3-hierarchy d3-shape`. These packages ship no TypeScript types, so a TypeScript site also needs `npm install -D @types/d3-hierarchy @types/d3-shape`.
5. **Draw the chart.** Write the site's own components (React server components, for example) that call the layout at build time and turn its result into SVG. This is the chart's drawing code; this repo supplies only the layout. The layout's options include `measure`, which the site writes for its own font (see rule 2 below); nothing uses it until the layout is called, so write it in this step and check it on the page, where each label should fit its pill. The layout file's types describe what it returns, and the chart that uses it in `src/charts/` draws the same result with D3, so it shows what goes where. For the hierarchy map, `hierarchyLayout(tree, options)` returns:

   - `root`: the root node.
   - `groups`: one per child of the root, each with `nodes` (that child first, then every node under it, parents before children) and `box`, the rectangle behind them that hover can tint.
   - `bounds`: `left`, `right`, `top` and `bottom`. They give the SVG's `viewBox`: `-left top left+right bottom-top`.

   Each node (`Placed`) has its position (`x`, `y`), `kind` (`root`; `branch`, a node with children, drawn as a pill; or `leaf`, a node without, drawn as a dot), `side` (`1` right of the root, `-1` left), its label as `lines` (one or two, with their `y`), the size of its label's pill (`width`, `height`; 0 for a leaf) and `fontSize`, the `TreeNode` it came from (`node`, for `href` and `description`), and `path`, the link from its parent (the root has none). `src/charts/hierarchy/hierarchyMap.ts` is the chart that draws it with D3.

Rules for a layout file:

1. **It stands alone.** It imports only D3 modules and `shapes.ts`, so the two files are copied without changes. The chart (`hierarchyMap.ts`) imports it, so the demo and its tests cover the same code.
2. **It never measures the page.** The host passes a `measure(text, fontSize, kind)` function: an estimate in the demo, or widths from the font's own metrics in a site.
3. **The copy is not edited.** When the layout changes here, copy the file again. Changes the site needs go into this repo first.
