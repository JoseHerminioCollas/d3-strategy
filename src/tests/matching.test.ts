import { countryKey, worldCountries } from "@charts/geo/worldMap";
import { charts, type ChartType } from "@charts/core/registry";
import { closelyLinked } from "../data/coins";
import { animates } from "../jitter";
import { chartAnimates, datasetsFor, fits } from "../matching";
import { datasets, type DatasetKey } from "../presets";

const chartTypes = Object.keys(charts) as ChartType[];
const datasetKeys = Object.keys(datasets) as DatasetKey[];

test.each(chartTypes)("%s is only offered data of its own shape", (type) => {
  const offered = datasetsFor(type);
  expect(offered.length).toBeGreaterThan(0);
  for (const key of offered) {
    expect(datasets[key].shape).toBe(charts[type].shape);
  }
});

test("every data set can be drawn by some chart", () => {
  for (const key of datasetKeys) {
    expect(chartTypes.some((type) => fits(type, key))).toBe(true);
  }
});

test("the presets cover at least two shapes", () => {
  const shapes = new Set(datasetKeys.map((key) => datasets[key].shape));
  expect(shapes.size).toBeGreaterThanOrEqual(2);
});

test("every series data set has one value per x in each series", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "series") continue;
    for (const s of set.data.series) {
      expect(s.values).toHaveLength(set.data.x.length);
    }
  }
});

test("every points data set has finite coordinates and positive sizes", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "points") continue;
    expect(set.data.length).toBeGreaterThan(0);
    for (const p of set.data) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      if (p.size !== undefined) expect(p.size).toBeGreaterThan(0);
    }
  }
});

test("every matrix data set is square, a row and a column per name", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "matrix") continue;
    expect(set.data.values).toHaveLength(set.data.names.length);
    for (const row of set.data.values) {
      expect(row).toHaveLength(set.data.names.length);
    }
  }
});

test("every records data set has one value per field in each row", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "records") continue;
    expect(set.data.rows.length).toBeGreaterThan(0);
    for (const row of set.data.rows) {
      expect(row.values).toHaveLength(set.data.fields.length);
      for (const v of row.values) expect(Number.isFinite(v)).toBe(true);
    }
  }
});

test("every geo data set names each country once, by an id on the map", () => {
  const onMap = new Map(worldCountries().map((c) => [countryKey(c), c]));
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "geo") continue;
    const ids = set.data.regions.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const region of set.data.regions) {
      expect(onMap.get(region.id)?.properties.name).toBe(region.name);
      expect(Number.isFinite(region.value)).toBe(true);
    }
  }
});

test("a data set is not offered to a chart it rules out", () => {
  expect(datasetsFor("heatmap")).toContain("coinCorrelations");
  expect(datasetsFor("chord")).toEqual(["phones"]);
  expect(datasetsFor("ridgeline")).not.toContain("stablecoinSupply");
});

test.each(["coinCorrelations", "coinCorrelations2025"] as const)(
  "%s is the same both ways, and 100 with itself",
  (key) => {
    const { names, values } = datasets[key].data;
    names.forEach((_, i) => {
      expect(values[i][i]).toBe(100);
      names.forEach((_, j) => expect(values[i][j]).toBe(values[j][i]));
    });
  },
);

test("only made-up data, and the letters, are animated by changing values", () => {
  expect(chartAnimates("heatmap", "phones")).toBe(true);
  expect(chartAnimates("chord", "phones")).toBe(true);
  // The letters are of no text in particular.
  expect(chartAnimates("bar", "letters")).toBe(true);
  const real = datasetKeys.filter(
    (key) => datasets[key].source !== "madeUp" && key !== "letters",
  );
  expect(real.length).toBeGreaterThan(20);
  for (const key of real) {
    for (const type of Object.keys(charts) as ChartType[]) {
      expect(chartAnimates(type, key), `${type}, ${key}`).toBe(false);
    }
  }
});

test("every flows data set links known nodes, with amounts and no cycles", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "flows") continue;
    const ids = set.data.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const next = new Map<string, string[]>(ids.map((id) => [id, []]));
    for (const link of set.data.links) {
      expect(next.has(link.source) && next.has(link.target)).toBe(true);
      expect(link.value).toBeGreaterThan(0);
      next.get(link.source)!.push(link.target);
    }
    // A walk from any node never comes back to a node on its own path.
    const visit = (id: string, path: Set<string>): void => {
      expect(path.has(id)).toBe(false);
      for (const to of next.get(id)!) visit(to, new Set([...path, id]));
    };
    for (const id of ids) visit(id, new Set());
  }
});

test("Bitcoin's prices and transactions cover the same year, day by day", () => {
  const prices = datasets.bitcoinPrice.data;
  const transactions = datasets.bitcoinTransactions.data;
  expect(transactions).toHaveLength(365);
  expect(transactions.map((d) => +d.date)).toEqual(prices.map((d) => +d.date));
  for (const d of transactions) expect(d.value).toBeGreaterThan(0);
});

test("the coins by month are offered to the bump chart, not where Bitcoin hides the rest", () => {
  expect(fits("bump", "coinsByMonth")).toBe(true);
  expect(fits("ridgeline", "coinsByMonth")).toBe(false);
  expect(datasets.coinsByMonth.data.series).toHaveLength(10);
});

test("the D3 modules link only to each other, and each has a place in the tree", () => {
  const ids = datasets.d3.data.nodes.map((n) => n.id);
  expect(ids).toHaveLength(30);
  for (const { source, target } of datasets.d3.data.links) {
    expect(ids).toContain(source);
    expect(ids).toContain(target);
  }
  const leaves = datasets.d3Tree.data.children!.flatMap((g) =>
    g.children!.map((m) => m.name),
  );
  expect([...leaves].sort()).toEqual([...ids].sort());
});

test("the coins' measures agree with their other data sets", () => {
  const { fields, rows } = datasets.coinRecords.data;
  expect(fields).toHaveLength(6);
  for (const { label, values } of rows) {
    const point = datasets.coinReturns.data.find((p) => p.label === label)!;
    expect([values[0], values[2], values[3]]).toEqual([
      point.size,
      point.y,
      point.x,
    ]);
  }
});

test("every graph data set links known nodes, each pair once", () => {
  for (const key of datasetKeys) {
    const set = datasets[key];
    if (set.shape !== "graph") continue;
    const ids = set.data.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = set.data.links.map((l) => `${l.source}|${l.target}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const l of set.data.links) {
      expect(ids).toContain(l.source);
      expect(ids).toContain(l.target);
    }
  }
});

test("the maps offer three data sets, and shares stay within 0 to 100", () => {
  for (const chart of ["choropleth", "globe"] as const)
    expect(datasetsFor(chart)).toEqual([
      "lifeExpectancy",
      "internetUse",
      "urbanShare",
    ]);
  for (const key of ["internetUse", "urbanShare"] as const)
    for (const { value } of datasets[key].data.regions) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
});

test("an earlier date has the same coins with other figures", () => {
  const { coinRecords: now, coinRecords2025: before } = datasets;
  expect(before.data.fields).toEqual(now.data.fields);
  before.data.rows.forEach((row, i) => {
    expect(row.label).toBe(now.data.rows[i].label);
    expect(row.values).not.toEqual(now.data.rows[i].values);
  });
  expect(datasets.coinCorrelations2025.data.values).not.toEqual(
    datasets.coinCorrelations.data.values,
  );
});

test("the coin graph links the pairs that move closely together", () => {
  const { names, values } = datasets.coinCorrelations.data;
  const { nodes, links } = datasets.coinLinks.data;
  expect(nodes.map((n) => n.id)).toEqual(names);
  const linked = (a: string, b: string) =>
    links.some((l) => l.source === a && l.target === b);
  names.forEach((a, i) =>
    names.forEach((b, j) => {
      expect(linked(a, b)).toBe(j > i && values[i][j] >= closelyLinked);
    }),
  );
});

// The chord diagram still needs real data (issue #59).
test.each(chartTypes.filter((type) => type !== "chord"))(
  "%s offers at least three data sets",
  (type) => {
    expect(datasetsFor(type).length).toBeGreaterThanOrEqual(3);
  },
);

test("made-up data says so in its name, and comes after the real data", () => {
  for (const key of datasetKeys) {
    const madeUp = datasets[key].source === "madeUp";
    expect(datasets[key].label.endsWith("(made up)"), key).toBe(madeUp);
  }
  // The chord diagram has no real data yet (issue #59).
  for (const type of chartTypes.filter((t) => t !== "chord")) {
    const madeUp = datasetsFor(type).map(
      (key) => datasets[key].source === "madeUp",
    );
    expect(madeUp, type).toEqual([...madeUp].sort((a, b) => +a - +b));
    expect(madeUp[0], type).toBe(false);
  }
});

test("every chart whose values can move can animate, but the maps", () => {
  const still = ["choropleth", "globe"];
  for (const type of chartTypes) {
    expect(
      datasetsFor(type).some((key) => chartAnimates(type, key)),
      type,
    ).toBe(animates(charts[type].shape) && !still.includes(type));
  }
});
