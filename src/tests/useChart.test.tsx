import { StrictMode } from "react";
import { render } from "@testing-library/react";
import type { ChartSize } from "@charts/contract";
import histogram from "@charts/histogram";
import type { OptionsOf } from "@charts/registry";
import { useChart } from "@hooks/useChart";
import { histogramOptions } from "./options";

const data = [1, 2, 2, 3, 8];

function View(props: {
  data?: number[];
  size?: ChartSize;
  options?: OptionsOf<"histogram">;
}) {
  const ref = useChart(
    histogram,
    props.size ?? { width: 300, height: 300 },
    props.data ?? data,
    props.options ?? histogramOptions,
  );
  return <div ref={ref} />;
}

const viewBoxOf = (container: HTMLElement) =>
  container
    .querySelector("svg")!
    .getAttribute("viewBox")!
    .split(/[\s,]+/)
    .map(Number);

test("creates one chart under StrictMode", () => {
  const { container } = render(
    <StrictMode>
      <View />
    </StrictMode>,
  );
  expect(container.querySelectorAll(".chart")).toHaveLength(1);
  expect(container.querySelector("rect.bin")).not.toBeNull();
});

test("applies changed options to the same chart", () => {
  const { container, rerender } = render(
    <View options={{ ...histogramOptions, label: "A" }} />,
  );
  const root = container.querySelector(".chart")!;
  const bar = container.querySelector("rect.bin");
  expect(root.getAttribute("aria-label")).toBe("A");

  // Same values in a new object: nothing is re-applied.
  rerender(<View options={{ ...histogramOptions, label: "A" }} />);
  expect(container.querySelector("rect.bin")).toBe(bar);

  rerender(<View options={{ ...histogramOptions, label: "B" }} />);
  expect(container.querySelector(".chart")).toBe(root);
  expect(root.getAttribute("aria-label")).toBe("B");
});

test("resizes the same chart when the size prop changes", () => {
  const { container, rerender } = render(
    <View size={{ width: 300, height: 300 }} />,
  );
  const root = container.querySelector(".chart");
  const bar = container.querySelector("rect.bin");
  expect(viewBoxOf(container)).toEqual([0, 0, 300, 300]);

  rerender(<View size={{ width: 600, height: 300 }} />);
  expect(container.querySelector(".chart")).toBe(root);
  expect(container.querySelector("rect.bin")).toBe(bar);
  expect(viewBoxOf(container)).toEqual([0, 0, 600, 300]);
});

test("does not resize for an equal size written inline", () => {
  const { container, rerender } = render(
    <View size={{ width: 300, height: 300 }} />,
  );
  const before = container.innerHTML;
  rerender(<View size={{ width: 300, height: 300 }} />);
  expect(container.innerHTML).toBe(before);
});
