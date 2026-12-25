// src/tests/chartContract.ts
import { describe, expect, test } from "vitest";
import type { ChartFactory, ChartOptions } from "@charts/core/contract";

export type ContractFixture<D> = {
  /** Data the chart draws. */
  data: D;
  /** Different data that draws the same number of marks as `data`. */
  changed: D;
  /** The chart's empty value, such as []. */
  empty: D;
  /** CSS selector for the chart's data marks, such as "rect.bin". */
  marks: string;
  /**
   * The chart's height follows its content with these options (rule 10),
   * so only the viewBox width is checked against the size.
   */
  contentHeight?: boolean;
  /**
   * The chart is an HTML table (rule 11): its root is a group, and any
   * `<svg>` in it is part of a cell, so there is no viewBox to check.
   */
  html?: boolean;
};

const size = { width: 300, height: 300 };

const viewBoxOf = (el: Element) =>
  (el.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);

/**
 * Checks the behavior rules in CONTRACT.md that types cannot.
 * Every chart module calls this once from its test file, with complete
 * options for the chart (charts hold no defaults, rule 4).
 */
export function describeChartContract<D, O extends ChartOptions>(
  name: string,
  factory: ChartFactory<D, O>,
  fixture: ContractFixture<D>,
  base: O,
) {
  // duration: 0 keeps every change synchronous (rule 12). Options passed
  // to update() are a complete set (rule 4), so each one starts from base.
  const options = (more: Partial<ChartOptions> = {}): O => ({
    ...base,
    duration: 0,
    ...more,
  });
  const make = () => factory({ ...size, ...options() });
  /** The viewBox the size gives: its height may follow the content. */
  const expectViewBox = (svg: Element, width: number, height: number) => {
    const [x, y, w, h] = viewBoxOf(svg);
    expect([x, y, w]).toEqual([0, 0, width]);
    if (fixture.contentHeight) expect(h).toBeGreaterThan(0);
    else expect(h).toBe(height);
  };
  const marksOf = (chart: Element) =>
    Array.from(chart.querySelectorAll(fixture.marks));

  describe(`${name} follows the chart contract`, () => {
    test("returns a detached HTML element with update and destroy (rule 2)", () => {
      const chart = make();
      expect(chart).toBeInstanceOf(HTMLElement);
      expect(chart.isConnected).toBe(false);
      expect(chart.querySelector("svg, canvas, table")).not.toBeNull();
      expect(typeof chart.update).toBe("function");
      expect(typeof chart.destroy).toBe("function");
    });

    test("does not draw data until update() (rule 2)", () => {
      expect(marksOf(make())).toHaveLength(0);
    });

    test("draws marks on update()", () => {
      const chart = make();
      chart.update(fixture.data);
      expect(marksOf(chart).length).toBeGreaterThan(0);
    });

    test("updates in place, reusing structure and marks (rule 3)", () => {
      const chart = make();
      const structure = Array.from(chart.querySelectorAll("*"));
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.update(fixture.changed);
      const after = marksOf(chart);
      expect(
        after,
        "fixture.changed must draw as many marks as fixture.data",
      ).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
      structure.forEach((node) => expect(chart.contains(node)).toBe(true));
    });

    test("the same data twice changes nothing (rule 3)", () => {
      const chart = make();
      chart.update(fixture.data);
      const before = chart.outerHTML;
      chart.update(fixture.data);
      expect(chart.outerHTML).toBe(before);
    });

    test("handles empty data (rule 3)", () => {
      const chart = make();
      expect(() => chart.update(fixture.empty)).not.toThrow();
      chart.update(fixture.data);
      expect(() => chart.update(fixture.empty)).not.toThrow();
    });

    test("is labelled for screen readers (rule 11)", () => {
      const chart = make();
      expect(chart.getAttribute("role")).toBe(fixture.html ? "group" : "img");
      expect(chart.getAttribute("aria-label")).toBeTruthy();
    });

    test("applies options passed to update() (rules 4, 11)", () => {
      const chart = make();
      chart.update(fixture.data, options({ label: "Changed" }));
      expect(chart.getAttribute("aria-label")).toBe("Changed");
    });

    test("keeps the current options when update() gets none (rule 4)", () => {
      const chart = make();
      chart.update(fixture.data, options({ label: "Changed" }));
      chart.update(fixture.changed);
      expect(chart.getAttribute("aria-label")).toBe("Changed");
    });

    test("keeps the same marks when options change (rule 4)", () => {
      const chart = make();
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.update(fixture.data, options({ label: "Changed" }));
      const after = marksOf(chart);
      expect(after).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("touches nothing outside its root (rule 5)", () => {
      const head = document.head.innerHTML;
      const body = document.body.innerHTML;
      const chart = make();
      chart.update(fixture.data);
      chart.update(fixture.changed, options({ label: "Changed" }));
      expect(document.head.innerHTML).toBe(head);
      expect(document.body.innerHTML).toBe(body);
    });

    test("instances do not affect each other (rule 5)", () => {
      const host = document.createElement("div");
      document.body.append(host);
      const a = make();
      const b = make();
      host.append(a, b);
      a.update(fixture.data);
      const snapshot = a.outerHTML;
      b.update(fixture.changed, options({ label: "Changed" }));
      b.destroy();
      expect(a.outerHTML).toBe(snapshot);
      host.remove();
    });

    test("does nothing after destroy() (rule 8)", () => {
      const chart = make();
      chart.update(fixture.data);
      chart.destroy();
      const snapshot = chart.outerHTML;
      const marks = marksOf(chart);
      chart.update(fixture.changed, options({ label: "Changed" }));
      chart.resize?.({ width: size.width * 2, height: size.height });
      expect(chart.outerHTML).toBe(snapshot);
      marksOf(chart).forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("an <svg> gets its viewBox from width and height (rule 10)", (ctx) => {
      const svg = make().querySelector("svg");
      if (!svg || fixture.html) return ctx.skip();
      expectViewBox(svg, size.width, size.height);
    });

    test("resize() re-lays out and keeps the marks (rule 10)", (ctx) => {
      const chart = make();
      if (!chart.resize) return ctx.skip();
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.resize({ width: size.width * 2, height: size.height });
      const svg = chart.querySelector("svg");
      if (svg && !fixture.html) {
        expectViewBox(svg, size.width * 2, size.height);
      }
      const after = marksOf(chart);
      expect(after).toHaveLength(marks.length);
      after.forEach((mark, i) => expect(mark).toBe(marks[i]));
    });

    test("a <canvas> chart implements resize() (rule 10)", (ctx) => {
      const chart = make();
      if (!chart.querySelector("canvas")) return ctx.skip();
      expect(typeof chart.resize).toBe("function");
    });

    test("methods do not shadow DOM properties (rule 13)", () => {
      const chart = make();
      const plain = document.createElement("div");
      for (const key of Object.keys(chart)) {
        expect(key in plain, `"${key}" shadows an HTMLElement property`).toBe(
          false,
        );
      }
    });
  });
}
