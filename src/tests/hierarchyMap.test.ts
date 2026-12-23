import hierarchyMap from "@charts/hierarchy/hierarchyMap";
import type { TreeNode } from "@charts/core/shapes";
import { describeChartContract } from "./chartContract";
import { hierarchyMapOptions } from "./options";

const tree: TreeNode = {
  name: "Root",
  href: "/root",
  description: "The root",
  children: [
    {
      name: "Alpha",
      href: "/alpha",
      children: [
        { name: "a1", href: "/a1", description: "First of alpha" },
        { name: "a2" },
      ],
    },
    {
      name: "A long branch name",
      children: [{ name: "b1" }, { name: "b2" }],
    },
    { name: "Gamma", children: [{ name: "c1" }] },
  ],
};

/** The same nodes, with other links and descriptions. */
const changed: TreeNode = {
  ...tree,
  href: "/other",
  children: tree.children!.map((b) => ({
    ...b,
    description: `About ${b.name}`,
  })),
};

describeChartContract(
  "hierarchyMap",
  hierarchyMap,
  {
    data: tree,
    changed,
    empty: { name: "" },
    marks: "a.node",
    contentHeight: true,
  },
  hierarchyMapOptions,
);

describeChartContract(
  "hierarchyMap in the host's height",
  hierarchyMap,
  { data: tree, changed, empty: { name: "" }, marks: "a.node" },
  { ...hierarchyMapOptions, fitHeight: false },
);

const make = () =>
  hierarchyMap({ width: 300, height: 300, ...hierarchyMapOptions });

const translate = (el: Element) =>
  /translate\(([-\d.e]+),([-\d.e]+)\)/
    .exec(el.getAttribute("transform")!)!
    .slice(1)
    .map(Number);

const node = (chart: Element, name: string) =>
  Array.from(chart.querySelectorAll("a.node")).find(
    (a) => a.querySelector("text")!.textContent === name,
  )!;

test("draws the root, a pill per branch and a dot per leaf, with a link to each", () => {
  const chart = make();
  chart.update(tree);
  expect(chart.querySelectorAll("a.node-root rect")).toHaveLength(1);
  expect(chart.querySelectorAll("a.node-branch rect")).toHaveLength(3);
  expect(chart.querySelectorAll("a.node-leaf circle")).toHaveLength(5);
  expect(chart.querySelectorAll("path.link")).toHaveLength(8);
});

test("puts each branch, its leaves and their links in a group with a box", () => {
  const chart = make();
  chart.update(tree);
  const groups = chart.querySelectorAll("g.branch");
  expect(groups).toHaveLength(3);
  const alpha = groups[0];
  expect(alpha.querySelector("rect.box")).not.toBeNull();
  expect(
    Array.from(alpha.querySelectorAll("a.node text"), (t) => t.textContent),
  ).toEqual(["Alpha", "a1", "a2"]);
  expect(alpha.querySelectorAll("path.link")).toHaveLength(3);
  // The box holds the branch's leaves: its height spans both rows.
  const box = alpha.querySelector("rect.box")!;
  const [, y1] = translate(node(chart, "a1"));
  const [, y2] = translate(node(chart, "a2"));
  const top = Number(box.getAttribute("y"));
  const height = Number(box.getAttribute("height"));
  expect(top).toBeLessThan(Math.min(y1, y2));
  expect(top + height).toBeGreaterThan(Math.max(y1, y2));
});

test("splits the branches between the right and the left by their leaves", () => {
  const chart = make();
  chart.update(tree);
  const [alpha] = translate(node(chart, "Alpha"));
  const [gamma] = translate(node(chart, "Gamma"));
  expect(alpha).toBeGreaterThan(0);
  expect(gamma).toBeLessThan(0);
  // Leaves on the left are anchored at their end, toward the branch.
  expect(
    node(chart, "c1").querySelector("text")!.getAttribute("text-anchor"),
  ).toBe("end");
});

test("nodes link to their href and show their description on hover", () => {
  const chart = make();
  chart.update(tree);
  const a1 = node(chart, "a1");
  expect(a1.getAttribute("href")).toBe("/a1");
  expect(a1.querySelector("title")!.textContent).toBe("First of alpha");
  // Without an href a node is not a link; its name is its hover text.
  expect(node(chart, "a2").hasAttribute("href")).toBe(false);
  expect(node(chart, "a2").querySelector("title")!.textContent).toBe("a2");
});

test("wraps long branch labels onto two lines", () => {
  const chart = make();
  chart.update(tree);
  const lines = (name: string) =>
    Array.from(chart.querySelectorAll("a.node-branch text"), (t) =>
      Array.from(t.querySelectorAll("tspan"), (s) => s.textContent),
    ).find((l) => l.join(" ") === name);
  expect(lines("A long branch name")).toHaveLength(2);
  expect(lines("Alpha")).toEqual(["Alpha"]);
});

test("draws the same tree as nested lists of links", () => {
  const chart = make();
  chart.update(tree);
  const list = chart.querySelector("nav.tree-list")!;
  expect(list.querySelector("p.tree-root a")!.getAttribute("href")).toBe(
    "/root",
  );
  expect(
    Array.from(
      list.querySelectorAll("ul.tree-branches > li > a"),
      (a) => a.textContent,
    ),
  ).toEqual(["Alpha", "A long branch name", "Gamma"]);
  expect(list.querySelectorAll("ul.tree-leaves a")).toHaveLength(5);
  const a1 = list.querySelector('a[href="/a1"]')!;
  expect(a1.getAttribute("title")).toBe("First of alpha");
});

test("draws nothing for an empty tree, and only the root for a lone root", () => {
  const chart = make();
  chart.update(tree);
  chart.update({ name: "" });
  expect(
    chart.querySelectorAll("a.node, path.link, nav li, nav p"),
  ).toHaveLength(0);
  chart.update({ name: "Alone" });
  expect(chart.querySelectorAll("a.node")).toHaveLength(1);
  expect(chart.querySelectorAll("path.link")).toHaveLength(0);
});

test("fits the map inside the margin at any size", () => {
  const chart = make();
  chart.update(tree);
  const fitted = () => chart.querySelector("g.map")!.getAttribute("transform");
  const before = fitted();
  chart.resize?.({ width: 600, height: 300 });
  expect(fitted()).not.toBe(before);
});

test("a first drawing fades in in place; nodes that stay move", async () => {
  const chart = hierarchyMap({
    width: 300,
    height: 300,
    ...hierarchyMapOptions,
    duration: 200,
  });
  chart.update(tree);
  const map = chart.querySelector("g.map")!;
  const placed = map.getAttribute("transform");
  const a1 = node(chart, "a1");
  const at = a1.getAttribute("transform");
  // Placed at once, transparent, then fading in without moving.
  expect(placed).toMatch(/scale/);
  expect(a1.getAttribute("opacity")).toBe("0");
  await new Promise((resolve) => setTimeout(resolve, 100));
  const midway = Number(a1.getAttribute("opacity"));
  expect(midway).toBeGreaterThan(0);
  expect(midway).toBeLessThan(1);
  expect(a1.getAttribute("transform")).toBe(at);
  expect(map.getAttribute("transform")).toBe(placed);
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(a1.getAttribute("opacity")).toBe("1");
  chart.destroy();
});

test("with fitHeight, the chart takes the map's shape at any given height", () => {
  const viewBox = (height: number, width = 300) => {
    const chart = hierarchyMap({ width, height, ...hierarchyMapOptions });
    chart.update(tree);
    return chart
      .querySelector("svg")!
      .getAttribute("viewBox")!
      .split(",")
      .map(Number);
  };
  const [, , w, h] = viewBox(300);
  expect(w).toBe(300);
  expect(h).not.toBe(300);
  // The host's height is not used; the width sets the scale.
  expect(viewBox(900)).toEqual([0, 0, 300, h]);
  // Twice the width: the map, inside the margins, scales with the space.
  // The space above and below is the margin plus paddingY.
  const { margin, paddingY } = hierarchyMapOptions;
  const marginY = margin + paddingY;
  const scale = (600 - 2 * margin) / (300 - 2 * margin);
  expect(viewBox(300, 600)[3]).toBeCloseTo(
    (h - 2 * marginY) * scale + 2 * marginY,
  );
});

test("draws a deeper tree to its last level, on the map and in the list", () => {
  const chart = make();
  const deep: TreeNode = {
    name: "Life",
    children: [
      { name: "Bacteria" },
      {
        name: "Animals",
        children: [
          { name: "Insects" },
          { name: "Mammals", children: [{ name: "Bats" }, { name: "Whales" }] },
        ],
      },
    ],
  };
  chart.update(deep);
  // Bacteria and the three leaves are dots; Animals and Mammals are pills.
  expect(chart.querySelectorAll("a.node-leaf")).toHaveLength(4);
  expect(chart.querySelectorAll("a.node-branch")).toHaveLength(2);
  expect(chart.querySelectorAll("g.branch")).toHaveLength(2);
  // Whales, under Mammals, is a column further out than Mammals.
  const [mammals] = translate(node(chart, "Mammals"));
  const [whales] = translate(node(chart, "Whales"));
  expect(Math.abs(whales)).toBeGreaterThan(Math.abs(mammals));
  // The list nests to the same depth.
  const list = chart.querySelector("nav.tree-list")!;
  expect(
    Array.from(
      list.querySelectorAll("ul.tree-leaves ul.tree-leaves a"),
      (a) => a.textContent,
    ),
  ).toEqual(["Bats", "Whales"]);
});
