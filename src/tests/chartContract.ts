// src/tests/chartContract.ts
import { describe, expect, test } from "vitest";
import type { ChartFactory, ChartOptions } from "@charts/contract";

export type ContractFixture<D> = {
  /** Data the chart draws. */
  data: D;
  /** Different data that draws the same number of marks as `data`. */
  changed: D;
  /** The chart's empty value, such as []. */
  empty: D;
  /** CSS selector for the chart's data marks, such as "rect.bin". */
  marks: string;
};

const size = { width: 300, height: 300 };

const viewBoxOf = (el: Element) =>
  (el.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);

/**
 * Checks the behavior rules in CONTRACT.md that types cannot.
 * Every chart module calls this once from its test file.
 */
export function describeChartContract<D, O extends ChartOptions>(
  name: string,
  factory: ChartFactory<D, O>,
  fixture: ContractFixture<D>,
  extraOptions?: Omit<O, keyof ChartOptions>,
) {
  // duration: 0 keeps every change synchronous (rule 12). Options passed
  // to update() replace the old ones (rule 4), so they repeat it.
  const options = (more: ChartOptions = {}) =>
    ({ ...extraOptions, duration: 0, ...more }) as O;
  const make = () => factory({ ...size, ...options() });
  const marksOf = (chart: Element) =>
    Array.from(chart.querySelectorAll(fixture.marks));

  describe(`${name} follows the chart contract`, () => {
    test("returns a detached HTML element with update and destroy (rule 2)", () => {
      const chart = make();
      expect(chart).toBeInstanceOf(HTMLElement);
      expect(chart.isConnected).toBe(false);
      expect(chart.querySelector("svg, canvas")).not.toBeNull();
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
      expect(chart.getAttribute("role")).toBe("img");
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

    test("replaces options instead of merging them (rule 4)", () => {
      const chart = make();
      const original = chart.getAttribute("aria-label");
      chart.update(fixture.data, options({ label: "Changed" }));
      chart.update(fixture.data, options());
      expect(chart.getAttribute("aria-label")).toBe(original);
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
      if (!svg) return ctx.skip();
      expect(viewBoxOf(svg)).toEqual([0, 0, size.width, size.height]);
    });

    test("resize() re-lays out and keeps the marks (rule 10)", (ctx) => {
      const chart = make();
      if (!chart.resize) return ctx.skip();
      chart.update(fixture.data);
      const marks = marksOf(chart);
      chart.resize({ width: size.width * 2, height: size.height });
      const svg = chart.querySelector("svg");
      if (svg) {
        expect(viewBoxOf(svg)).toEqual([0, 0, size.width * 2, size.height]);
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
