import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";

const select = (name: string) => screen.getByRole("combobox", { name });
const option = (name: string) => screen.getByRole("option", { name });
const choose = (control: string, label: string) =>
  fireEvent.change(select(control), {
    target: { value: (option(label) as HTMLOptionElement).value },
  });
const expectSelected = (label: string) =>
  expect((option(label) as HTMLOptionElement).selected).toBe(true);
const animate = () => screen.getByRole("button", { name: "Animate" });

test("shows the histogram first", () => {
  const { container } = render(<App />);
  expectSelected("Histogram");
  expect(container.querySelectorAll(".chart")).toHaveLength(1);
  expect(container.querySelectorAll("rect.bin").length).toBeGreaterThan(0);
});

test("switches to the line chart: dated data, with no symbols", () => {
  const { container } = render(<App />);
  choose("Chart", "Line");
  expectSelected("Line");
  expectSelected("Quality level");
  expect(container.querySelectorAll(".chart")).toHaveLength(1);
  expect(container.querySelector("path.line")).not.toBeNull();
  expect(container.querySelector("path.point")).toBeNull();
  expect(container.querySelector("rect.bin")).toBeNull();
});

test("groups the charts by data shape, alphabetical in each group", () => {
  render(<App />);
  const groups = Array.from(
    select("Chart").querySelectorAll("optgroup"),
    (g) => [
      g.label,
      Array.from(g.querySelectorAll("option"), (o) => o.textContent),
    ],
  );
  expect(groups).toEqual([
    ["Numbers", ["Beeswarm", "Box plot", "Density", "Histogram"]],
    ["Labelled values", ["Bar", "Donut", "Pie", "Radial bar"]],
    ["Values over time", ["Area", "Calendar heatmap", "Line", "Time series"]],
    ["Networks", ["Adjacency matrix", "Arc diagram", "Force graph"]],
    [
      "Trees",
      [
        "Circle packing",
        "Dendrogram",
        "Hierarchy map",
        "Icicle",
        "Radial tree",
        "Sunburst",
        "Tidy tree",
        "Treemap",
      ],
    ],
    [
      "Series",
      [
        "Bump chart",
        "Grouped bar",
        "Multi-line",
        "Ridgeline",
        "Stacked area",
        "Stacked bar",
        "Streamgraph",
      ],
    ],
    [
      "Points",
      ["Bubble chart", "Contour density", "Hexbin", "Scatter plot", "Voronoi"],
    ],
    ["Tables", ["Chord diagram", "Heatmap"]],
    ["Records", ["Parallel coordinates", "Radar"]],
    ["Maps", ["Choropleth", "Globe"]],
    ["Flows", ["Sankey"]],
  ]);
});

test("labels the chart for screen readers", () => {
  render(<App />);
  expect(
    screen.getByRole("img", { name: "Histogram of 14 values" }),
  ).toBeInTheDocument();
});

test("toggles the animation with one button", () => {
  render(<App />);
  expect(animate()).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(animate());
  expect(animate()).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(animate());
  expect(animate()).toHaveAttribute("aria-pressed", "false");
});

test("switches the data set", () => {
  render(<App />);
  choose("Data", "Test scores");
  expectSelected("Test scores");
  expect(
    screen.getByRole("img", { name: "Histogram of 25 values" }),
  ).toBeInTheDocument();
});

test("switches the size without replacing the chart", () => {
  const { container } = render(<App />);
  const chart = container.querySelector(".chart");
  choose("Size", "Wide");
  expect(container.querySelector(".chart")).toBe(chart);
  expect(
    container
      .querySelector(".chart svg")!
      .getAttribute("viewBox")!
      .split(/[\s,]+/)
      .map(Number),
  ).toEqual([0, 0, 600, 300]);
});

test("offers only the data sets the chart can draw", () => {
  render(<App />);
  expect(
    screen.getByRole("option", { name: "Test scores" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Fruit sales" })).toBeNull();
});

test("switching to the bar chart switches to data it can draw", () => {
  const { container } = render(<App />);
  choose("Chart", "Bar");
  expectSelected("Fruit sales");
  expect(screen.queryByRole("option", { name: "Sample" })).toBeNull();
  expect(container.querySelectorAll("rect.bar")).toHaveLength(5);
  expect(
    screen.getByRole("img", { name: "Bar of 5 values" }),
  ).toBeInTheDocument();
});

test("keeps the data set when the new chart can draw it", () => {
  render(<App />);
  choose("Data", "Test scores");
  choose("Chart", "Box plot");
  expectSelected("Test scores");
});

test("draws the pie chart from labelled data", () => {
  const { container } = render(<App />);
  choose("Chart", "Pie");
  expect(container.querySelectorAll("path.slice")).toHaveLength(5);
});

test("draws the donut from labelled data", () => {
  // The hole itself is tested in pieChart.test.ts.
  const { container } = render(<App />);
  choose("Chart", "Donut");
  expect(container.querySelectorAll("path.slice")).toHaveLength(5);
});

test("draws the radial bar chart from labelled data", () => {
  const { container } = render(<App />);
  choose("Chart", "Radial bar");
  expect(container.querySelectorAll("path.radial-bar")).toHaveLength(5);
});

test.each([
  ["Box plot", "rect.box", 1],
  ["Density", "path.density", 1],
  ["Beeswarm", "circle.point", 14],
])("draws the %s from numbers", (chart, marks, count) => {
  const { container } = render(<App />);
  choose("Chart", chart);
  expect(container.querySelectorAll(marks)).toHaveLength(count);
});

test.each([
  ["Area", "path.area", 1],
  ["Calendar heatmap", "rect.day", 14],
])("draws the %s from dated data", (chart, marks, count) => {
  const { container } = render(<App />);
  choose("Chart", chart);
  expect(container.querySelectorAll(marks)).toHaveLength(count);
});

test.each([
  ["Arc diagram", "g.arc-node", 21],
  ["Adjacency matrix", "text.matrix-row", 21],
  ["Tidy tree", "g.tree-node", 28],
  ["Dendrogram", "g.tree-node", 28],
  ["Radial tree", "g.tree-node", 28],
  ["Treemap", "g.cell", 27],
  ["Circle packing", "g.pack-node", 28],
  ["Sunburst", "path.segment", 28],
  ["Icicle", "g.icicle-node", 28],
])("draws the %s", (chart, marks, count) => {
  const { container } = render(<App />);
  choose("Chart", chart);
  expect(container.querySelectorAll(marks)).toHaveLength(count);
});

test("draws the choropleth: a world map shaded by life expectancy", () => {
  const { container } = render(<App />);
  choose("Chart", "Choropleth");
  expectSelected("Life expectancy by country");
  expect(
    container.querySelectorAll("path.country[data-level]").length,
  ).toBeGreaterThan(160);
  expect(
    screen.getByRole("img", { name: /^Choropleth of \d+ countries$/ }),
  ).toBeInTheDocument();
});

test("draws the globe from the same geo data", () => {
  const { container } = render(<App />);
  choose("Chart", "Globe");
  expectSelected("Life expectancy by country");
  expect(container.querySelector("path.graticule")).not.toBeNull();
  expect(
    screen.getByRole("img", { name: /^Globe of \d+ countries$/ }),
  ).toBeInTheDocument();
  // Moving values are hard to follow on the maps: no animation.
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  choose("Chart", "Choropleth");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
});

test("draws the Sankey: stablecoins flowing to their chains", () => {
  const { container } = render(<App />);
  choose("Chart", "Sankey");
  expectSelected("Stablecoins by chain (billion US$)");
  expect(container.querySelectorAll("rect.flow-node")).toHaveLength(13);
  expect(container.querySelectorAll("path.flow-link")).toHaveLength(21);
  expect(
    screen.getByRole("img", {
      name: "Sankey of 21 flows between 13 nodes",
    }),
  ).toBeInTheDocument();
  choose("Data", "Stablecoins on smaller chains (million US$)");
  expect(container.querySelectorAll("rect.flow-node")).toHaveLength(12);
  expect(
    Array.from(
      container.querySelectorAll("text.flow-name"),
      (t) => t.textContent,
    ),
  ).toContain("Hedera 25.5");
});

test("draws parallel coordinates: a line per country, an axis per field", () => {
  const { container } = render(<App />);
  choose("Chart", "Parallel coordinates");
  expectSelected("Countries: six measures");
  expect(container.querySelectorAll("path.pc-line")).toHaveLength(8);
  expect(container.querySelectorAll("g.pc-axis")).toHaveLength(6);
  expect(
    screen.getByRole("img", {
      name: "Parallel coordinates of 8 rows on 6 fields",
    }),
  ).toBeInTheDocument();
});

test("draws the radar: a shape per country, a spoke per field", () => {
  const { container } = render(<App />);
  choose("Chart", "Radar");
  expectSelected("Countries: six measures");
  expect(container.querySelectorAll("path.radar-area")).toHaveLength(8);
  expect(container.querySelectorAll("line.radar-spoke")).toHaveLength(6);
  expect(container.querySelectorAll("g.key-entry")).toHaveLength(8);
});

test("draws the time series from dated data", () => {
  const { container } = render(<App />);
  choose("Chart", "Time series");
  expectSelected("Quality level");
  expect(container.querySelectorAll("path.point")).toHaveLength(14);
});

test("the force graph hides the animation control and names nodes and links", () => {
  const { container } = render(<App />);
  fireEvent.click(animate());
  choose("Chart", "Force graph");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  // Back on a chart that animates, the control returns, switched off.
  choose("Chart", "Histogram");
  expect(animate()).toHaveAttribute("aria-pressed", "false");
  choose("Chart", "Force graph");
  expect(container.querySelectorAll("g.node")).toHaveLength(21);
  expect(
    screen.getByRole("img", {
      name: /^Force graph of 21 nodes and \d+ links$/,
    }),
  ).toBeInTheDocument();
});

test("credits the author in the footer, with links to their site and the code", () => {
  render(<App />);
  const footer = screen.getByRole("contentinfo");
  expect(footer).toHaveTextContent(
    "Designed and developed by Goatstone 2026 · Source on GitHub",
  );
  expect(screen.getByRole("link", { name: "Goatstone" })).toHaveAttribute(
    "href",
    "https://goatstone.com",
  );
  expect(
    screen.getByRole("link", { name: "Source on GitHub" }),
  ).toHaveAttribute("href", "https://github.com/goatstone/d3-strategy");
});

test("the hierarchy map draws D3's modules by purpose, without animation", () => {
  const { container } = render(<App />);
  choose("Chart", "Hierarchy map");
  expectSelected("D3 modules by purpose");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  expect(container.querySelectorAll("a.node-leaf")).toHaveLength(21);
  expect(
    screen.getByRole("img", { name: "Hierarchy map of 28 nodes" }),
  ).toBeInTheDocument();
});

test("draws the countries on a log x scale, and the clusters on a linear one", () => {
  const { container } = render(<App />);
  choose("Chart", "Scatter plot");
  const xTicks = () =>
    Array.from(
      container.querySelectorAll("svg > g:first-of-type .tick text"),
      (t) => t.textContent,
    ).filter(Boolean);
  choose("Data", "Countries: income and life expectancy");
  // Powers of ten on a log scale.
  expect(xTicks()).toEqual(expect.arrayContaining(["1", "10", "100"]));
  // The axis ends at the data, not at the next power of ten.
  expect(xTicks()).not.toContain("1,000");
  // The data set titles the axes.
  expect(
    Array.from(
      container.querySelectorAll("text.axis-title"),
      (t) => t.textContent,
    ),
  ).toEqual(["Income per person (thousand US$)", "Life expectancy (years)"]);
  // A chart's first drawing is immediate; later ones move by transitions,
  // which don't run here. So the clusters are checked on a new chart.
  choose("Data", "Three clusters");
  choose("Chart", "Voronoi");
  expect(xTicks()).toEqual(expect.arrayContaining(["0", "20", "40"]));
});
