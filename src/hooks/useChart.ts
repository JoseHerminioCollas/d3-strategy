// src/hooks/useChart.ts
import { useEffect, useRef } from "react";
import type {
  ChartElement,
  ChartFactory,
  ChartOptions,
  ChartSize,
} from "@charts/contract";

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

export function useChart<D, O extends ChartOptions>(
  factory: ChartFactory<D, O>,
  size: ChartSize,
  data: D,
  options?: O,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartElement<D, O> | null>(null);
  const applied = useRef<{ data?: D; options?: O }>({});
  // The size the host asked for, read by the ResizeObserver for the aspect ratio.
  const appliedSize = useRef<ChartSize>(size);
  const { width, height } = size;

  // Create the chart once per factory, at the current size.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = factory({ ...size, ...options } as ChartSize & O);
    chartRef.current = chart;
    applied.current = { options };
    appliedSize.current = size;
    container.replaceChildren(chart);

    // Tell the chart when its container changes width, keeping the aspect
    // ratio of the requested size. Charts without resize() simply scale
    // through their viewBox.
    let observer: ResizeObserver | undefined;
    if (chart.resize && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(([entry]) => {
        const shown = entry.contentRect.width;
        const aspect = appliedSize.current.height / appliedSize.current.width;
        if (shown > 0) chart.resize?.({ width: shown, height: shown * aspect });
      });
      observer.observe(container);
    }

    return () => {
      observer?.disconnect();
      chart.destroy();
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factory]);

  // Apply a new size from the host. Compared by value, so a size object
  // written inline does not resize the chart on every render.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const previous = appliedSize.current;
    if (previous.width === width && previous.height === height) return;
    appliedSize.current = { width, height };
    chart.resize?.({ width, height });
  }, [factory, width, height]);

  // Push data and options in. Options written inline are a new object on
  // every render, so they are compared field by field and passed to the
  // chart only when a value actually changed.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const optionsChanged = !shallowEqual(applied.current.options, options);
    if (!optionsChanged && applied.current.data === data) return;
    // Options removed by the host must reset the chart to its defaults
    // (rule 4), so an empty object is passed rather than nothing.
    chart.update(data, optionsChanged ? (options ?? ({} as O)) : undefined);
    applied.current = { data, options };
  }, [factory, data, options]);

  return containerRef;
}
