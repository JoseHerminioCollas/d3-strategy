import {
  animates,
  jitter,
  jitterDated,
  jitterFlows,
  jitterGeo,
  jitterLabelled,
  jitterMatrix,
  jitterRecords,
  jitterPoints,
  jitterShaped,
} from "../jitter";

const data = [0, 10, -5];

test("moves nothing when the random value is in the middle", () => {
  expect(jitter(data, 5, () => 0.5)).toEqual(data);
});

test("moves by exactly maxStep at the ends of the random range", () => {
  expect(jitter(data, 5, () => 0)).toEqual([-5, 5, -10]);
  expect(jitter(data, 5, () => 1)).toEqual([5, 15, 0]);
});

test("keeps every step whole and within maxStep", () => {
  const values = Array.from({ length: 200 }, (_, i) => i);
  const moved = jitter(values, 3);
  moved.forEach((v, i) => {
    const step = v - values[i];
    expect(Number.isInteger(step)).toBe(true);
    expect(Math.abs(step)).toBeLessThanOrEqual(3);
  });
});

test("returns a new array and leaves the input unchanged", () => {
  const input = [1, 2, 3];
  const output = jitter(input, 5, () => 1);
  expect(output).not.toBe(input);
  expect(input).toEqual([1, 2, 3]);
});

test("jitterLabelled moves the values and keeps the labels", () => {
  const input = [
    { label: "a", value: 0 },
    { label: "b", value: 10 },
  ];
  expect(jitterLabelled(input, 5, () => 1)).toEqual([
    { label: "a", value: 5 },
    { label: "b", value: 15 },
  ]);
  expect(input[0].value).toBe(0);
});

test("jitterShaped keeps the shape tag", () => {
  expect(jitterShaped({ shape: "numbers", data: [1] }, 5, () => 1)).toEqual({
    shape: "numbers",
    data: [6],
  });
  expect(
    jitterShaped(
      { shape: "labelled", data: [{ label: "a", value: 9 }] },
      5,
      () => 0,
    ),
  ).toEqual({ shape: "labelled", data: [{ label: "a", value: 4 }] });
});

test("steps in tenths when maxStep is below one", () => {
  expect(jitter([2.8], 0.3, () => 1)).toEqual([3.1]);
  expect(jitter([2.8], 0.3, () => 0)).toEqual([2.5]);
  const moved = jitter([1, 2, 3], 0.3);
  moved.forEach((v, i) => {
    expect(Math.abs(v - (i + 1))).toBeLessThanOrEqual(0.3 + 1e-9);
    expect(Number(v.toFixed(1))).toBe(v);
  });
});

test("jitterShaped moves series values, keeping x and names", () => {
  const x = ["Q1", "Q2"];
  const moved = jitterShaped(
    { shape: "series", data: { x, series: [{ name: "a", values: [1, 2] }] } },
    5,
    () => 1,
  );
  expect(moved).toEqual({
    shape: "series",
    data: { x, series: [{ name: "a", values: [6, 7] }] },
  });
  expect(animates("series")).toBe(true);
});

test("jitterSeries keeps values that start at zero or above from going below", () => {
  const moved = jitterShaped(
    {
      shape: "series",
      data: { x: ["a", "b"], series: [{ name: "a", values: [1, -10] }] },
    },
    5,
    () => 0,
  );
  expect(moved.data).toEqual({
    x: ["a", "b"],
    series: [{ name: "a", values: [0, -15] }],
  });
});

test("jitterShaped moves points' x and y, keeping size and label", () => {
  const moved = jitterShaped(
    { shape: "points", data: [{ x: 1, y: 2, size: 3, label: "a" }] },
    5,
    () => 1,
  );
  expect(moved).toEqual({
    shape: "points",
    data: [{ x: 6, y: 7, size: 3, label: "a" }],
  });
  expect(animates("points")).toBe(true);
});

test("jitterPoints keeps coordinates at zero or above there", () => {
  expect(jitterPoints([{ x: 1, y: -1 }], 5, () => 0)).toEqual([
    { x: 0, y: -6 },
  ]);
});

test("jitterMatrix moves values, keeping names and zero or above", () => {
  expect(
    jitterMatrix(
      {
        names: ["a", "b"],
        values: [
          [1, 2],
          [3, -1],
        ],
      },
      5,
      () => 0,
    ),
  ).toEqual({
    names: ["a", "b"],
    values: [
      [0, 0],
      [0, -6],
    ],
  });
  expect(animates("matrix")).toBe(true);
});

test("jitterRecords steps each field by a share of its largest value", () => {
  const data = {
    fields: [{ name: "small" }, { name: "large", unit: "m" }],
    rows: [
      { label: "a", values: [1, 100] },
      { label: "b", values: [0.5, 500] },
    ],
  };
  // 10% of 1 is 0.1; 10% of 500 is 50.
  expect(jitterRecords(data, 10, () => 1)).toEqual({
    fields: data.fields,
    rows: [
      { label: "a", values: [1.1, 150] },
      { label: "b", values: [0.6, 550] },
    ],
  });
  expect(jitterRecords(data, 10, () => 0).rows[1].values).toEqual([0.4, 450]);
  expect(jitterShaped({ shape: "records", data }, 10, () => 0.5)).toEqual({
    shape: "records",
    data,
  });
  expect(animates("records")).toBe(true);
});

test("jitterGeo moves values, keeping ids, names, unit and zero or above", () => {
  const data = {
    unit: "years",
    regions: [
      { id: "076", name: "Brazil", value: 75 },
      { id: "392", name: "Japan", value: 0 },
    ],
  };
  expect(jitterGeo(data, 1, () => 1)).toEqual({
    unit: "years",
    regions: [
      { id: "076", name: "Brazil", value: 76 },
      { id: "392", name: "Japan", value: 1 },
    ],
  });
  expect(jitterGeo(data, 1, () => 0).regions.map((r) => r.value)).toEqual([
    74, 0,
  ]);
  expect(jitterShaped({ shape: "geo", data }, 1, () => 0.5)).toEqual({
    shape: "geo",
    data,
  });
  expect(animates("geo")).toBe(true);
});

test("jitterFlows moves amounts, keeping nodes and every amount above zero", () => {
  const data = {
    unit: "k$",
    nodes: [{ id: "a" }, { id: "b" }],
    links: [
      { source: "a", target: "b", value: 10 },
      { source: "b", target: "a", value: 1 },
    ],
  };
  expect(jitterFlows(data, 1, () => 1)).toEqual({
    ...data,
    links: [
      { source: "a", target: "b", value: 11 },
      { source: "b", target: "a", value: 2 },
    ],
  });
  // 1 - 1 would be zero: it stops at the smallest step, 1.
  expect(jitterFlows(data, 1, () => 0).links.map((l) => l.value)).toEqual([
    9, 1,
  ]);
  expect(jitterShaped({ shape: "flows", data }, 1, () => 0.5)).toEqual({
    shape: "flows",
    data,
  });
  expect(animates("flows")).toBe(true);
});

test("jitterShaped keeps dates, and leaves graphs unchanged", () => {
  const date = new Date(2017, 3, 18);
  expect(
    jitterShaped({ shape: "dated", data: [{ date, value: 1 }] }, 5, () => 1),
  ).toEqual({ shape: "dated", data: [{ date, value: 6 }] });
  const graph = { shape: "graph" as const, data: { nodes: [], links: [] } };
  expect(jitterShaped(graph, 5)).toBe(graph);
  expect(animates("graph")).toBe(false);
  expect(animates("dated")).toBe(true);
});

test("labelled and dated values stop at zero, and others may be below it", () => {
  const down = () => 0;
  expect(jitterLabelled([{ label: "a", value: 2 }], 5, down)[0].value).toBe(0);
  const date = new Date(2024, 0, 1);
  expect(jitterDated([{ date, value: 2 }], 5, down)[0].value).toBe(0);
  expect(jitterDated([{ date, value: -2 }], 5, down)[0].value).toBe(-7);
});
