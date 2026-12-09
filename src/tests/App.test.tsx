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
