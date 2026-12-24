# D3 Strategy

[![Node.js CI](https://github.com/goatstone/d3-strategy/actions/workflows/node.js.yml/badge.svg)](https://github.com/goatstone/d3-strategy/actions/workflows/node.js.yml)

The purpose of this repository is to establish strategies for working with D3.js that keep D3 code independent of any framework, with React as the first host. It is the reference for new D3 projects.

**Live demo:** [goatstone.com/d3-strategy](https://goatstone.com/d3-strategy/)

**D3 website:** [d3js.org](https://d3js.org) · **React website:** [react.dev](https://react.dev)

## Issues addressed (goals)

The aim is to make D3 development faster, keep D3 code independent of any framework, and give every D3 project the same starting point. Items marked _planned_ are described in the docs but not yet in the code.

1. **Framework-agnostic D3**: charts follow a small contract (create, update with data and options, resize, destroy) and import nothing but D3.
2. **DOM ownership**: the framework provides a mount point; the chart returns its own root element, and D3 owns everything inside it, whether SVG, canvas or HTML overlays.
3. **Updating with new data**: data joins and transitions update the chart in place.
4. **Lifecycle**: creating, swapping and cleaning up charts safely, including React StrictMode. Switching the graph type in the demo exercises this.
5. **Interaction** (_planned_, [#11](https://github.com/goatstone/d3-strategy/issues/11)): charts report user actions as DOM events.
6. **Styling and theming**: CSS classes, `currentcolor` and CSS custom properties.
7. **Sizing**: `viewBox` scaling, and re-layout when the container is resized.
8. **Accessibility**: charts are labelled for screen readers.
9. **Testing**: charts are tested as plain functions, without a framework.
10. **Framework adapters**: a thin React hook, and how to write one for another framework.
11. **Reuse**: start a project from this repo, copy its core files, or copy only a layout file for a page drawn at build time. See [START_NEW_PROJECT.md](START_NEW_PROJECT.md).

## Documentation

- [CONTRACT.md](CONTRACT.md): the chart contract. How D3 charts are written so any framework can host them.
- [DOM_STRATEGIES.md](DOM_STRATEGIES.md): who owns the DOM, React or D3. The strategies compared, and when to use each.
- [START_NEW_PROJECT.md](START_NEW_PROJECT.md): starting a new project from this repo, or adding a chart to an existing project at runtime or at build time.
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

| Command               | What it does                                                                 |
| --------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`         | Starts the dev server with hot reload                                        |
| `npm run build`       | Type-checks with `tsc -b`, then builds the site into `dist/`                 |
| `npm run build:pages` | Builds the site into `dist/` with relative paths, as the Pages workflow does |
| `npm run preview`     | Serves the built `dist/` locally, to check a build                           |
| `npm test`            | Runs the Vitest tests in watch mode; `npm test -- --run` runs them once      |
| `npm run lint`        | Runs ESLint                                                                  |

CI (`.github/workflows/node.js.yml`) runs `npm ci`, `npm run lint`, `npm run build` and `npm test -- --run` on every push.

The live demo deploys itself: on every push to `main`, `.github/workflows/pages.yml` runs the tests, builds with `npm run build:pages` and publishes `dist/` to GitHub Pages. `dist/` is not committed.

## License

[MIT](LICENSE) for the code. The data in `src/data/` belongs to its sources, listed in `src/data/sources.ts` and on the demo's About page. The Coin Metrics figures are under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): credit them, and don't use them commercially.
