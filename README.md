# D3 Strategy

[![Node.js CI](https://github.com/goatstone/d3-strategy/actions/workflows/node.js.yml/badge.svg)](https://github.com/goatstone/d3-strategy/actions/workflows/node.js.yml)

The purpose of this repository is to establish strategies for working with D3.js that keep D3 code independent of any framework, with React as the first host. It is the reference for new D3 projects.

**Live demo:** [goatstone.com/d3-strategy](https://goatstone.com/d3-strategy/)

**D3 website:** [d3js.org](https://d3js.org) · **React website:** [react.dev](https://react.dev)

## Issues addressed (goals)

The aim is to make D3 development faster, keep D3 code independent of any framework, and give every D3 project the same starting point. Items marked *planned* are described in the docs but not yet in the code.

1. **Framework-agnostic D3**: charts follow a small contract (create, update with data and options, resize, destroy) and import nothing but D3.
2. **DOM ownership**: the framework provides a mount point; the chart returns its own root element, and D3 owns everything inside it, whether SVG, canvas or HTML overlays.
3. **Updating with new data**: data joins and transitions update the chart in place.
4. **Lifecycle**: creating, swapping and cleaning up charts safely, including React StrictMode. Switching the graph type in the demo exercises this.
5. **Interaction** (*planned*, [#11](https://github.com/goatstone/d3-strategy/issues/11)): charts report user actions as DOM events.
6. **Styling and theming**: CSS classes, `currentcolor` and CSS custom properties.
7. **Sizing**: `viewBox` scaling, and re-layout when the container is resized.
8. **Accessibility**: charts are labelled for screen readers.
9. **Testing**: charts are tested as plain functions, without a framework.
10. **Framework adapters**: a thin React hook, and how to write one for another framework.
11. **Reuse**: start a project from this repo, copy its core files, or copy only a layout file for a page drawn at build time. See [Starting a new project from this repo](#starting-a-new-project-from-this-repo).

## Documentation

- [CONTRACT.md](CONTRACT.md): the chart contract. How D3 charts are written so any framework can host them.
- [DOM_STRATEGIES.md](DOM_STRATEGIES.md): who owns the DOM, React or D3. The strategies compared, and when to use each.
- [EXISTING_LIBRARIES.md](EXISTING_LIBRARIES.md): how other chart libraries and D3 projects approach the same problems, and what this repository takes from them.

## Getting started

Requires Node.js 20 or later (CI tests 20, 22 and 24) and npm.

```sh
git clone https://github.com/goatstone/d3-strategy.git
cd d3-strategy
npm install
npm run dev
```

`npm run dev` starts the Vite dev server and prints the local URL, usually http://localhost:5173.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server with hot reload |
| `npm run build` | Type-checks with `tsc -b`, then builds the site into `dist/` |
| `npm run build:pages` | Builds the site into `dist/` with relative paths, as the Pages workflow does |
| `npm run preview` | Serves the built `dist/` locally, to check a build |
| `npm test` | Runs the Vitest tests in watch mode; `npm test -- --run` runs them once |
| `npm run lint` | Runs ESLint |

CI (`.github/workflows/node.js.yml`) runs `npm ci`, `npm run lint`, `npm run build` and `npm test -- --run` on every push.

The live demo deploys itself: on every push to `main`, `.github/workflows/pages.yml` runs the tests, builds with `npm run build:pages` and publishes `dist/` to GitHub Pages. `dist/` is not committed.

## Starting a new project from this repo

This repository is meant to be the starting point for new D3 projects. Starting a real project from it is how that is being tested, so expect the steps below to change.

### A new project

Use the whole repository, with fresh git history. Either:

- On GitHub, click **Use this template** on this repository's page. This creates a new repository with the same files and no shared history.
- Or copy the files without git history: `npx degit goatstone/d3-strategy my-chart-project`.

Don't fork it: a fork stays linked to this repository and is meant for contributing back.

Then remove the demo parts you don't need:

| Demo only | Keep |
|---|---|
| `src/App.tsx`, `src/components/`, `src/presets.ts`, `src/matching.ts`, `src/jitter.ts` | `src/charts/contract.ts`, `src/hooks/useChart.ts` |
| `src/tests/App.test.tsx`, `src/tests/matching.test.ts`, `src/tests/jitter.test.ts` | `src/tests/chartContract.ts` and the chart tests |
| `src/charts/registry.ts` and `src/charts/shapes.ts`, if the project has one chart (keep `shapes.ts` with the hierarchy map or its layout, which import it) | `src/styles/chart.css` |

### An existing project

Copy the core files. They import only D3, React (the adapter) and Vitest (the tests):

| File | Role |
|---|---|
| `src/charts/contract.ts` | The contract's types |
| `src/hooks/useChart.ts` | The React adapter |
| `src/tests/chartContract.ts` | The conformance suite every chart runs |
| `src/styles/chart.css` | Chart colors as CSS custom properties |
| `src/charts/histogram.ts`, or another chart in `src/charts/` | A chart to use as a pattern |

Then:

1. Install D3: `npm install d3` and `npm install -D @types/d3`.
2. `chartContract.ts` imports `@charts/contract`. Add the `@charts` alias (see `vite.config.ts`) or change it to a relative path.
3. Write each chart as described in [CONTRACT.md](CONTRACT.md), and port D3 examples with [Porting a D3 example](CONTRACT.md#porting-a-d3-example).

### Only a layout, for a page drawn at build time

Some charts keep their layout in a file of its own: the positions, sizes and link paths, computed with no DOM. A site that renders its pages at build time, such as a Next.js static export, can copy only that file. It computes the layout while building, and the site's own components (React, for example) draw static SVG from the result, so the page works without JavaScript (the [build-time strategy](DOM_STRATEGIES.md#build-time)).

| File | Role |
|---|---|
| `src/charts/hierarchyLayout.ts` | The hierarchy map's layout: `hierarchyLayout(tree, options)` returns the root, each branch with its leaves and hover box, and the map's bounds. It needs only `d3-hierarchy` and `d3-shape`. |
| `src/charts/shapes.ts` | The data types, including the `TreeNode` the layout takes. It imports nothing. |

Steps:

1. **Get the data ready.** The layout takes only its data shape, here a `TreeNode` (`name`, and optionally `href`, `description` and `children`), and knows nothing about the site. The site's own code turns its content, files or database into that shape first, before any D3 runs: it chooses the labels, the links and the hover text. Build this and check it before going further.
2. **Copy the files** in the table into the site, side by side, without changes.
3. **Install the D3 modules** they import: `npm install d3-hierarchy d3-shape`.
4. **Write `measure`** for the site's font (see rule 2 below).
5. **Call the layout at build time** and draw the result with the site's own components. Its `bounds` give the SVG's `viewBox`: `-left top left+right bottom-top`.

Rules for a layout file:

1. **It stands alone.** It imports only D3 modules and `shapes.ts`, so the two files are copied without changes. The chart (`hierarchyMap.ts`) imports it, so the demo and its tests cover the same code.
2. **It never measures the page.** The host passes a `measure(text, fontSize, kind)` function: an estimate in the demo, or widths from the font's own metrics in a site.
3. **The copy is not edited.** When the layout changes here, copy the file again. Changes the site needs go into this repo first.

[collasenglish.xyz](https://github.com/JoseHerminioCollas/collasenglish.xyz) is the first project to use this. Its grammar mind map (`/en/grammar/map/`) builds the map's `TreeNode` from its grammar content (`app/_lib/sectionTree.ts`) and copies `hierarchyLayout.ts` and `shapes.ts` to `app/_lib/`. It measures labels with Geist's character widths and draws the SVG in a React server component.

## License

[MIT](LICENSE)
