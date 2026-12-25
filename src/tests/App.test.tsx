import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "../App";
import { datasets } from "../presets";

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
  expectSelected("Bitcoin closing price");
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
    ["Prices by period", ["Candlestick"]],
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
    ["Matrices", ["Chord diagram", "Heatmap"]],
    ["Tables", ["Parallel coordinates", "Radar", "Table"]],
    ["Maps", ["Choropleth", "Globe"]],
    ["Flows", ["Sankey"]],
  ]);
});

test("labels the chart for screen readers", () => {
  render(<App />);
  expect(
    screen.getByRole("img", { name: "Histogram of 364 values" }),
  ).toBeInTheDocument();
});

test("toggles the animation with one button", () => {
  render(<App />);
  // Made-up data, which may change.
  choose("Chart", "Chord diagram");
  expect(animate()).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(animate());
  expect(animate()).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(animate());
  expect(animate()).toHaveAttribute("aria-pressed", "false");
});

test("switches the data set", () => {
  render(<App />);
  choose("Data", "Bitcoin blocks per day");
  expectSelected("Bitcoin blocks per day");
  expect(
    screen.getByRole("img", { name: "Histogram of 365 values" }),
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
    screen.getByRole("option", { name: "Bitcoin blocks per day" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("option", {
      name: "Ten large coins by Market Capitalization",
    }),
  ).toBeNull();
});

test("switching to the bar chart switches to data it can draw", () => {
  const { container } = render(<App />);
  choose("Chart", "Bar");
  expectSelected("Ten large coins by Market Capitalization");
  expect(
    screen.queryByRole("option", { name: "Bitcoin daily returns" }),
  ).toBeNull();
  expect(container.querySelectorAll("rect.bar")).toHaveLength(10);
  expect(
    screen.getByRole("img", { name: "Bar of 10 values" }),
  ).toBeInTheDocument();
});

test("keeps the data set when the new chart can draw it", () => {
  render(<App />);
  choose("Data", "Bitcoin blocks per day");
  choose("Chart", "Box plot");
  expectSelected("Bitcoin blocks per day");
});

test("draws the pie chart from labelled data", () => {
  const { container } = render(<App />);
  choose("Chart", "Pie");
  expect(container.querySelectorAll("path.slice")).toHaveLength(10);
});

test("draws the donut from labelled data", () => {
  // The hole itself is tested in pieChart.test.ts.
  const { container } = render(<App />);
  choose("Chart", "Donut");
  expect(container.querySelectorAll("path.slice")).toHaveLength(10);
});

test("draws the radial bar chart from labelled data", () => {
  const { container } = render(<App />);
  choose("Chart", "Radial bar");
  expect(container.querySelectorAll("path.radial-bar")).toHaveLength(10);
});

test.each([
  ["Box plot", "rect.box", 1],
  ["Density", "path.density", 1],
  ["Beeswarm", "circle.point", 364],
])("draws the %s from numbers", (chart, marks, count) => {
  const { container } = render(<App />);
  choose("Chart", chart);
  expect(container.querySelectorAll(marks)).toHaveLength(count);
});

test.each([
  ["Area", "path.area", 1],
  ["Calendar heatmap", "rect.day", 365],
])("draws the %s from dated data", (chart, marks, count) => {
  const { container } = render(<App />);
  choose("Chart", chart);
  expect(container.querySelectorAll(marks)).toHaveLength(count);
});

test.each([
  ["Arc diagram", "g.arc-node", 30],
  ["Adjacency matrix", "text.matrix-row", 30],
  ["Tidy tree", "g.tree-node", 38],
  ["Dendrogram", "g.tree-node", 38],
  ["Radial tree", "g.tree-node", 38],
  ["Treemap", "g.cell", 37],
  ["Circle packing", "g.pack-node", 38],
  ["Sunburst", "path.segment", 38],
  ["Icicle", "g.icicle-node", 38],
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
  // Real figures: no animation.
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  choose("Chart", "Choropleth");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
});

test("draws the Sankey: stablecoins flowing to their chains", () => {
  const { container } = render(<App />);
  choose("Chart", "Sankey");
  expectSelected("Stablecoin supply by chain, May 2026");
  const { nodes, links } = datasets.stablecoins.data;
  expect(container.querySelectorAll("rect.flow-node")).toHaveLength(
    nodes.length,
  );
  expect(container.querySelectorAll("path.flow-link")).toHaveLength(
    links.length,
  );
  expect(
    Array.from(
      container.querySelectorAll("text.flow-name"),
      (t) => t.textContent,
    ),
  ).toContain("Tether 193");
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
  expectSelected("Bitcoin closing price");
  expect(container.querySelectorAll("path.point")).toHaveLength(365);
});

test("the force graph hides the animation control and names nodes and links", () => {
  const { container } = render(<App />);
  choose("Chart", "Chord diagram");
  fireEvent.click(animate());
  choose("Chart", "Force graph");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  // Back on a chart that animates, the control returns, switched off.
  choose("Chart", "Chord diagram");
  expect(animate()).toHaveAttribute("aria-pressed", "false");
  choose("Chart", "Force graph");
  expect(container.querySelectorAll("g.node")).toHaveLength(30);
  expect(
    screen.getByRole("img", {
      name: /^Force graph of 30 nodes and \d+ links$/,
    }),
  ).toBeInTheDocument();
});

test("the heatmap of correlations offers no animation; the chord diagram gets other data", () => {
  const { container } = render(<App />);
  choose("Chart", "Heatmap");
  expectSelected("Coins: how closely prices moved together, year to May 2026");
  expect(container.querySelectorAll("g.heat-cell")).toHaveLength(100);
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  choose("Data", "Phone switches (made up)");
  fireEvent.click(animate());
  // Choosing real data turns a running animation off.
  choose("Data", "Coins: how closely prices moved together, year to May 2026");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  choose("Chart", "Chord diagram");
  expectSelected("Phone switches (made up)");
  expect(animate()).toHaveAttribute("aria-pressed", "false");
});

test("the header names the site and its author, and links to About", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "D3 Strategy by Goatstone",
  );
  expect(screen.getByRole("link", { name: "Goatstone" })).toHaveAttribute(
    "href",
    "https://goatstone.com",
  );
  expect(screen.getByRole("link", { name: "Goatstone" })).toHaveAttribute(
    "target",
    "_blank",
  );
  const about = screen.getByRole("link", { name: "About and data sources" });
  expect(about).toHaveTextContent("?");
  expect(about).toHaveAttribute("href", "#about");
});

test("the title says what is measured, and the scale only its unit", () => {
  const { container } = render(<App />);
  const title = () => screen.getByRole("heading", { level: 2 }).textContent;
  expect(title()).toBe("Bitcoin daily returns Histogram");
  choose("Chart", "Bar");
  expect(title()).toBe("Ten large coins by Market Capitalization Bar");
  expect(container.querySelector(".unit")).toHaveTextContent(/^billion US\$$/);
});

test("the controls come after the chart", () => {
  const { container } = render(<App />);
  const chart = container.querySelector(".chart")!;
  const controls = screen.getByRole("group", { name: "Chart controls" });
  expect(
    chart.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("the hierarchy map draws D3's modules by purpose, without animation", () => {
  const { container } = render(<App />);
  choose("Chart", "Hierarchy map");
  expectSelected("D3 modules by purpose");
  expect(screen.queryByRole("button", { name: "Animate" })).toBeNull();
  expect(container.querySelectorAll("a.node-leaf")).toHaveLength(30);
  expect(
    screen.getByRole("img", { name: "Hierarchy map of 38 nodes" }),
  ).toBeInTheDocument();
});

test("draws the countries on a log x scale, and the coins on a linear one", () => {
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
  // which don't run here. So the coins are checked on a new chart.
  choose("Data", "Coins: return and volatility");
  choose("Chart", "Voronoi");
  expect(xTicks()).toEqual(expect.arrayContaining(["40", "60", "80"]));
});

test("the About page credits every source, and each data set once", () => {
  window.location.hash = "#about";
  try {
    const { container } = render(<App />);
    expect(container.querySelector(".chart")).toBeNull();
    expect(screen.queryByRole("group", { name: "Chart controls" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "About and data sources" }),
    ).toHaveTextContent("?");
    const close = screen.getByRole("link", { name: "Back to the charts" });
    expect(close).toHaveTextContent("×");
    expect(close).toHaveAttribute("href", "#");
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "Designed and developed by Goatstone 2026 · Source on GitHub",
    );
    expect(
      screen.getByRole("link", { name: "Source on GitHub" }),
    ).toHaveAttribute("href", "https://github.com/goatstone/d3-strategy");
    expect(
      screen.getByRole("link", { name: "Coin Metrics community data" }),
    ).toHaveAttribute("href", "https://github.com/coinmetrics/data");
    expect(
      screen.getByRole("link", {
        name: "Creative Commons Attribution-NonCommercial 4.0 International",
      }),
    ).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by-nc/4.0/",
    );
    expect(
      Array.from(
        container.querySelectorAll(".about li"),
        (li) => li.textContent,
      ).sort(),
    ).toEqual(
      Object.values(datasets)
        .map((d) => d.label)
        .sort(),
    );
  } finally {
    window.location.hash = "";
  }
});

test("a note under the title explains the chart that needs it", () => {
  const { container } = render(<App />);
  const note = () => container.querySelector(".chart-note")?.textContent;
  const pick = (name: string, value: string) =>
    fireEvent.change(screen.getByRole("combobox", { name }), {
      target: { value },
    });
  expect(note()).toBeUndefined();
  pick("Chart", "adjacencyMatrix");
  pick("Data", "d3");
  expect(note()).toBe("Each row imports the columns marked");
  pick("Chart", "force");
  expect(note()).toBeUndefined();
});

test("the About page writes names in full", () => {
  window.location.hash = "#about";
  const { container } = render(<App />);
  window.location.hash = "";
  const text = container.querySelector(".about")!.textContent!;
  // Capitals in a row are an abbreviation; D3 and coins' names are not.
  expect(text.match(/\b[A-Z]{2,}\b/g) ?? []).toEqual([]);
  expect(text).toContain("Creative Commons Attribution-NonCommercial 4.0");
});

test("the About page credits D3 first, and Escape closes it", async () => {
  window.location.hash = "#about";
  const { container } = render(<App />);
  expect(container.querySelector(".about h3")).toHaveTextContent(
    "D3 (Data-Driven Documents)",
  );
  fireEvent.keyDown(window, { key: "a" });
  expect(window.location.hash).toBe("#about");
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(container.querySelector(".about")).toBeNull());
  expect(window.location.hash).toBe("");
  expect(container.querySelector(".chart")).not.toBeNull();
});

test("the text about a chart explains it, links to D3's documentation and lists its values", async () => {
  const { container } = render(<App />);
  choose("Chart", "Pie");
  const open = screen.getByRole("link", { name: "About this chart" });
  expect(open).toHaveAttribute("href", "#about-chart");
  window.location.hash = "#about-chart";
  await waitFor(() =>
    expect(container.querySelector(".chart-about")).not.toBeNull(),
  );
  // It takes the chart's place, under its title and over the controls.
  expect(container.querySelector(".chart")).toBeNull();
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "Ten large coins by Market Capitalization Pie",
  );
  expect(container).toHaveTextContent("Each slice's angle is its share");
  expect(screen.getByRole("link", { name: "d3.pie" })).toHaveAttribute(
    "href",
    "https://d3js.org/d3-shape/pie#pie",
  );
  expect(container).toHaveTextContent(
    "Read more about Pie chart at the site From Data to Viz",
  );
  expect(
    screen.getByRole("link", { name: "From Data to Viz" }),
  ).toHaveAttribute("href", "https://www.data-to-viz.com/caveat/pie.html");
  // Every slice once, those too thin for a name included.
  const items = [...container.querySelectorAll(".chart-values li")];
  expect(items).toHaveLength(10);
  expect(items[0].textContent).toMatch(/^Bitcoin: [\d,.]+ billion US\$$/);
  // Tab goes from the button into the text, so the text comes after it.
  const text = screen.getByRole("region", { name: "About this chart" });
  expect(
    screen
      .getByRole("link", { name: "About this chart" })
      .compareDocumentPosition(text),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  // It takes the focus itself, so the arrow keys scroll it.
  expect(text).toHaveAttribute("tabindex", "0");
  // Size has nothing to act on here: disabled, but in place.
  expect(select("Size")).toBeDisabled();
  // The other controls still work, and the text follows them.
  choose("Chart", "Donut");
  expect(container).toHaveTextContent("A pie with a hole");
  expect(
    screen.getByRole("link", { name: "About this chart" }),
  ).toHaveAttribute("href", "#");
  // Escape goes back to the chart, and the focus to the button.
  screen.getByRole("link", { name: "Back to the charts" }).focus();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(container.querySelector(".chart")).not.toBeNull());
  expectSelected("Donut");
  await waitFor(() =>
    expect(
      screen.getByRole("link", { name: "About this chart" }),
    ).toHaveFocus(),
  );
  expect(select("Size")).toBeEnabled();
});

test("on a phone the page opens with the chart filling the room", () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(max-width: 600px)",
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  try {
    render(<App />);
    expect(select("Size")).toHaveDisplayValue("Large");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("the text about a chart disables Animate, but leaves it in place", async () => {
  const { container } = render(<App />);
  choose("Chart", "Chord diagram");
  window.location.hash = "#about-chart";
  await waitFor(() =>
    expect(container.querySelector(".chart-about")).not.toBeNull(),
  );
  expect(animate()).toBeDisabled();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(container.querySelector(".chart")).not.toBeNull());
  expect(animate()).toBeEnabled();
});

test("the animation changes made-up values, and never real ones", () => {
  vi.useFakeTimers();
  try {
    const { container } = render(<App />);
    choose("Chart", "Heatmap");
    const values = () =>
      Array.from(
        container.querySelectorAll("g.heat-cell title"),
        (title) => title.textContent,
      );
    const wait = () => act(() => vi.advanceTimersByTime(10_000));
    choose("Data", "Phone switches (made up)");
    const madeUp = values();
    fireEvent.click(animate());
    wait();
    expect(values()).not.toEqual(madeUp);
    // Left running, it stops with the switch to real data.
    choose(
      "Data",
      "Coins: how closely prices moved together, year to May 2026",
    );
    const real = values();
    wait();
    expect(values()).toEqual(real);
  } finally {
    vi.useRealTimers();
  }
});
