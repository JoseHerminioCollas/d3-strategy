import globe from "@charts/geo/globe";
import { mapKeyRoom } from "@charts/geo/geoParts";
import { worldCountries } from "@charts/geo/worldMap";
import { describeChartContract } from "./chartContract";
import { changedGeo, geo } from "./geo";
import { globeOptions } from "./options";

describeChartContract(
  "globe",
  globe,
  {
    data: geo,
    changed: changedGeo,
    empty: { regions: [] },
    marks: "path.country",
  },
  globeOptions,
);

const make = (center: [number, number] = [15, 15]) =>
  globe({ width: 300, height: 200, ...globeOptions, duration: 0, center });

const countryOf = (chart: Element, name: string) =>
  Array.from(chart.querySelectorAll("path.country")).find((p) =>
    p.querySelector("title")!.textContent!.startsWith(`${name}:`),
  )!;

/** Whether a country is drawn on the side facing the viewer. */
const facing = (chart: Element, name: string) =>
  (countryOf(chart, name).getAttribute("d") ?? "").startsWith("M");

test("shows the half of the world around the center", () => {
  const chart = make();
  chart.update(geo);
  expect(chart.querySelectorAll("path.country")).toHaveLength(
    worldCountries().length,
  );
  expect(facing(chart, "Nigeria")).toBe(true);
  expect(facing(chart, "Japan")).toBe(false);
  chart.update(geo, { ...globeOptions, duration: 0, center: [140, 35] });
  expect(facing(chart, "Japan")).toBe(true);
  expect(facing(chart, "Brazil")).toBe(false);
});

test("shades countries and writes their values, as the choropleth does", () => {
  const chart = make();
  chart.update(geo);
  expect(countryOf(chart, "Nigeria").getAttribute("data-level")).toBe("1");
  expect(countryOf(chart, "Japan").getAttribute("data-level")).toBe("5");
  expect(countryOf(chart, "France").classList.contains("no-data")).toBe(true);
  expect(countryOf(chart, "Japan").querySelector("title")!.textContent).toBe(
    "Japan: 84 years",
  );
});

test("fits the globe as a circle inside the margin, with a graticule", () => {
  const chart = make();
  chart.update(geo);
  const numbers = chart
    .querySelector("path.geo-sphere")!
    .getAttribute("d")!
    .match(/-?[\d.]+/g)!
    .map(Number);
  const ys = numbers.filter((_, i) => i % 2 === 1);
  // The height limits the circle: it spans the height inside the margin,
  // above the key's line.
  expect(Math.min(...ys)).toBeCloseTo(globeOptions.margin, 0);
  expect(Math.max(...ys)).toBeCloseTo(
    200 - globeOptions.margin - mapKeyRoom,
    0,
  );
  expect(chart.querySelector("path.graticule")!.getAttribute("d")).toMatch(
    /^M/,
  );
});
