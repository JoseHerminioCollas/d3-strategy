import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";

test("shows the histogram first", () => {
  const { container } = render(<App />);
  expect(screen.getByRole("button", { name: "Histogram" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(container.querySelectorAll(".chart")).toHaveLength(1);
  expect(container.querySelectorAll("rect.bin").length).toBeGreaterThan(0);
});

test("switches to the line chart", () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Line" }));
  expect(screen.getByRole("button", { name: "Line" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(container.querySelectorAll(".chart")).toHaveLength(1);
  expect(container.querySelector("path.line")).not.toBeNull();
  expect(container.querySelector("rect.bin")).toBeNull();
});

test("labels the chart for screen readers", () => {
  render(<App />);
  expect(
    screen.getByRole("img", { name: "Histogram of 14 values" }),
  ).toBeInTheDocument();
});

test("has a control to turn the animation on", () => {
  render(<App />);
  expect(
    screen.getByRole("button", { name: "Animation ON" }),
  ).toBeInTheDocument();
});

test("switches the data set", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Test scores" }));
  expect(screen.getByRole("button", { name: "Test scores" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(
    screen.getByRole("img", { name: "Histogram of 25 values" }),
  ).toBeInTheDocument();
});

test("switches the size without replacing the chart", () => {
  const { container } = render(<App />);
  const chart = container.querySelector(".chart");
  fireEvent.click(screen.getByRole("button", { name: "Wide" }));
  expect(container.querySelector(".chart")).toBe(chart);
  expect(
    container
      .querySelector("svg")!
      .getAttribute("viewBox")!
      .split(/[\s,]+/)
      .map(Number),
  ).toEqual([0, 0, 600, 300]);
});

test("offers only the data sets the chart can draw", () => {
  render(<App />);
  expect(
    screen.getByRole("button", { name: "Test scores" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Fruit sales" })).toBeNull();
});

test("switching to the bar chart switches to data it can draw", () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Bar" }));
  expect(screen.getByRole("button", { name: "Fruit sales" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.queryByRole("button", { name: "Sample" })).toBeNull();
  expect(container.querySelectorAll("rect.bar")).toHaveLength(5);
  expect(
    screen.getByRole("img", { name: "Bar of 5 values" }),
  ).toBeInTheDocument();
});

test("keeps the data set when the new chart can draw it", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Test scores" }));
  fireEvent.click(screen.getByRole("button", { name: "Line" }));
  expect(screen.getByRole("button", { name: "Test scores" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("draws the pie chart from labelled data", () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pie" }));
  expect(container.querySelectorAll("path.slice")).toHaveLength(5);
});

test("draws the time series from dated data", () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Time series" }));
  expect(screen.getByRole("button", { name: "Quality level" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(container.querySelectorAll("path.point")).toHaveLength(14);
});

test("the force graph turns the animation off and names nodes and links", () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Animation ON" }));
  fireEvent.click(screen.getByRole("button", { name: "Force graph" }));
  const animate = screen.getByRole("button", { name: "Animation ON" });
  expect(animate).toBeDisabled();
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
  fireEvent.click(screen.getByRole("button", { name: "Hierarchy map" }));
  expect(
    screen.getByRole("button", { name: "D3 modules by purpose" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Animation ON" })).toBeDisabled();
  expect(container.querySelectorAll("a.node-leaf")).toHaveLength(21);
  expect(
    screen.getByRole("img", { name: "Hierarchy map of 28 nodes" }),
  ).toBeInTheDocument();
});
