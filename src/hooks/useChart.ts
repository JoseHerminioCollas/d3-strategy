// src/hooks/useChart.ts
import { useEffect, useRef } from "react";
import { attachTooltip } from "@charts/core/tooltip";
import type {
  ChartElement,
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/core/contract";

/**
 * The size a filling chart takes in a room: the room's height, and the
 * width `shape` gives it at that height, or the room's width if less.
 */
export const fillRoom = (room: ChartSize, shape: ChartSize): ChartSize => ({
  width: Math.min(room.width, (room.height * shape.width) / shape.height),
  height: room.height,
});

const shallowEqual = (a?: object, b?: object) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = Object.keys(ra);
  return (
    keys.length === Object.keys(rb).length &&
    keys.every((k) => Object.is(ra[k], rb[k]))
  );
};

/** The CSS variable a filling chart's width is shown at (App.css). */
const fillWidth = "--fill-width";
const showWidth = (container: HTMLElement, width: number) =>
  container.style.setProperty(fillWidth, `${width}px`);

export function useChart<D, O extends ChartOptions>(
  factory: ChartFactory<D, O>,
  size: ChartSize,
  data: D,
  options: O,
  fill = false,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Read by the ResizeObserver, which is made once per chart.
  const filling = useRef(fill);
  filling.current = fill;
  const shape = useRef(size);
  shape.current = size;
  const chartRef = useRef<ChartElement<D, O> | null>(null);
  const applied = useRef<{ data?: D; options?: O }>({});
  // The size the host asked for, read by the ResizeObserver for the aspect ratio.
  const appliedSize = useRef<ChartSize>(size);
  // The size the chart was last given, by creation or resize(). The
  // ResizeObserver skips widths the chart already has: it reports once as
  // soon as it starts watching, and again after every resize the host
  // makes, and a needless resize() would cut short running transitions.
  const givenSize = useRef<ChartSize>(size);
  const { width, height } = size;

  // Create the chart once per factory, at the current size.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = factory({ ...size, ...options });
    chartRef.current = chart;
    applied.current = { options };
    appliedSize.current = size;
    givenSize.current = size;
    container.replaceChildren(chart);
    // Hover text in a box of its own (tooltip.ts).
    const detachTooltip = attachTooltip(chart);

    // Tell the chart when its container changes width, keeping the aspect
    // ratio of the requested size. Charts without resize() simply scale
    // through their viewBox.
    let observer: ResizeObserver | undefined;
    if (chart.resize && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(([entry]) => {
        const { width: shown, height: tall } = entry.contentRect;
        // Filling, the chart takes the host's height at the requested
        // size's shape (fillRoom); otherwise the host's width, at that
        // shape.
        const next = filling.current
          ? fillRoom({ width: shown, height: tall }, shape.current)
          : {
              width: shown,
              height:
                (shown * appliedSize.current.height) /
                appliedSize.current.width,
            };
        // Less than half a pixel is rounding, not a new size.
        const same =
          Math.abs(next.width - givenSize.current.width) < 0.5 &&
          Math.abs(next.height - givenSize.current.height) < 0.5;
        if (!(shown > 0) || !(next.height > 0) || same) return;
        givenSize.current = next;
        if (filling.current) showWidth(container, next.width);
        chart.resize?.(next);
      });
      observer.observe(container);
    }

    return () => {
      observer?.disconnect();
      detachTooltip();
      chart.destroy();
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factory]);

  // Apply a new size from the host. Compared by value, so a size object
  // written inline does not resize the chart on every render. Filling,
  // the chart takes the host's room as it is now.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const container = containerRef.current;
    if (fill) {
      const box = container?.getBoundingClientRect();
      if (!container || !box || !(box.width > 0) || !(box.height > 0)) return;
      const next = fillRoom(box, { width, height });
      showWidth(container, next.width);
      const given = givenSize.current;
      if (given.width === next.width && given.height === next.height) return;
      givenSize.current = next;
      chart.resize?.(next);
      return;
    }
    container?.style.removeProperty(fillWidth);
    const previous = appliedSize.current;
    const given = givenSize.current;
    if (
      previous.width === width &&
      previous.height === height &&
      given.width === width &&
      given.height === height
    ) {
      return;
    }
    appliedSize.current = { width, height };
    givenSize.current = { width, height };
    chart.resize?.({ width, height });
  }, [factory, width, height, fill]);

  // Push data and options in. Options written inline are a new object on
  // every render, so they are compared field by field and passed to the
  // chart only when a value actually changed.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const optionsChanged = !shallowEqual(applied.current.options, options);
    if (!optionsChanged && applied.current.data === data) return;
    // Options are a complete set (rule 4), so changed ones replace the
    // chart's current options as a whole.
    chart.update(data, optionsChanged ? options : undefined);
    applied.current = { data, options };
  }, [factory, data, options]);

  return containerRef;
}
