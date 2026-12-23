import choropleth from "@charts/geo/choropleth";
import { worldCountries } from "@charts/geo/worldMap";
import { describeChartContract } from "./chartContract";
import { changedGeo, geo } from "./geo";
import { testOptions } from "./options";

describeChartContract(
  "choropleth",
  choropleth,
  {
    data: geo,
    changed: changedGeo,
    empty: { regions: [] },
    marks: "path.country",
  },
  testOptions,
);

const make = () =>
  choropleth({ width: 400, height: 250, ...testOptions, duration: 0 });

const countryOf = (chart: Element, name: string) =>
  Array.from(chart.querySelectorAll("path.country")).find((p) =>
    p.querySelector("title")!.textContent!.startsWith(`${name}:`),
  )!;

test("draws every country of the map but Antarctica", () => {
  const chart = make();
  chart.update(geo);
  const count = worldCountries().length;
  expect(count).toBeGreaterThan(170);
  expect(chart.querySelectorAll("path.country")).toHaveLength(count);
  expect(countryOf(chart, "Antarctica")).toBeUndefined();
  expect(countryOf(chart, "Brazil").getAttribute("d")).toMatch(/^M/);
});

test("shades countries from the smallest value to the largest", () => {
  const chart = make();
  chart.update(geo);
  expect(countryOf(chart, "Nigeria").getAttribute("data-level")).toBe("1");
  expect(countryOf(chart, "Brazil").getAttribute("data-level")).toBe("4");
  expect(countryOf(chart, "Japan").getAttribute("data-level")).toBe("5");
  chart.update(changedGeo);
  expect(countryOf(chart, "Nigeria").getAttribute("data-level")).toBe("5");
  expect(countryOf(chart, "Brazil").getAttribute("data-level")).toBe("1");
});

test("leaves countries with no value unshaded, and says so on hover", () => {
  const chart = make();
  chart.update(geo);
  const france = countryOf(chart, "France");
  expect(france.hasAttribute("data-level")).toBe(false);
  expect(france.classList.contains("no-data")).toBe(true);
  expect(france.querySelector("title")!.textContent).toBe("France: no data");
  expect(countryOf(chart, "Japan").classList.contains("no-data")).toBe(false);
});

test("writes the name, value and unit as hover text", () => {
  const chart = make();
  chart.update(geo);
  expect(countryOf(chart, "Japan").querySelector("title")!.textContent).toBe(
    "Japan: 84 years",
  );
  chart.update({
    unit: "%",
    regions: [{ id: "392", name: "Japan", value: 92 }],
  });
  expect(countryOf(chart, "Japan").querySelector("title")!.textContent).toBe(
    "Japan: 92%",
  );
});

test("fits the map inside the margin", () => {
  const chart = make();
  chart.update(geo);
  const box = chart.querySelector("path.geo-sphere")!.getAttribute("d")!;
  const numbers = box.match(/-?[\d.]+/g)!.map(Number);
  const xs = numbers.filter((_, i) => i % 2 === 0);
  expect(Math.min(...xs)).toBeLessThan(testOptions.margin + 1);
  expect(Math.max(...xs)).toBeGreaterThan(400 - testOptions.margin - 1);
});

test("a resize during the fade-in leaves the countries fully shown", () => {
  const chart = choropleth({
    width: 400,
    height: 250,
    ...testOptions,
    duration: 750,
  });
  chart.update(geo);
  const opacities = () =>
    new Set(
      Array.from(chart.querySelectorAll("path.country"), (p) =>
        p.getAttribute("opacity"),
      ),
    );
  expect(opacities()).toEqual(new Set(["0"]));
  chart.resize!({ width: 399, height: 249 });
  expect(opacities()).toEqual(new Set(["1"]));
});

test("a key under the map gives the five levels, smallest to largest value", () => {
  const chart = make();
  chart.update(geo);
  const key = chart.querySelector("g.level-key")!;
  expect(key.querySelectorAll("rect")).toHaveLength(5);
  expect(
    Array.from(key.querySelectorAll("text"), (t) => t.textContent),
  ).toEqual(["54", "84 years"]);
  const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(key.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  expect(x).toBeGreaterThan(0);
  expect(y).toBeGreaterThan(200);
  expect(y).toBeLessThan(250);
  chart.update({ regions: [] });
  expect(key.getAttribute("display")).toBe("none");
});
