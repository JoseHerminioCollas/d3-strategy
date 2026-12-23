import tidyTree from "@charts/hierarchy/tidyTree";
import { describeChartContract } from "./chartContract";
import { tidyTreeOptions } from "./options";
import { changedTree, emptyTree, translateOf, tree } from "./trees";
import { datasets } from "../presets";
import { minTextSize, nameSize } from "@charts/core/labelParts";
import { overlaps, textBox } from "@charts/core/labels";
import type { TreeNode } from "@charts/core/shapes";

describeChartContract(
  "tidyTree",
  tidyTree,
  { data: tree, changed: changedTree, empty: emptyTree, marks: "g.tree-node" },
  tidyTreeOptions,
);

const make = (layout: "tree" | "cluster" = "tree") =>
  tidyTree({ width: 400, height: 300, ...tidyTreeOptions, layout });

const placeOf = (chart: Element, name: string) =>
  translateOf(
    Array.from(chart.querySelectorAll("g.tree-node")).find(
      (g) => g.querySelector("text")!.textContent === name,
    )!,
  );

test("draws a dot and a name per node and a link per child", () => {
  const chart = make();
  chart.update(tree);
  expect(chart.querySelectorAll("g.tree-node")).toHaveLength(9);
  expect(chart.querySelectorAll("path.tree-link")).toHaveLength(8);
  expect(chart.querySelectorAll("g.tree-node.leaf")).toHaveLength(5);
});

test("puts each level a column further right", () => {
  const chart = make();
  chart.update(tree);
  const [rootX] = placeOf(chart, "Root");
  const [groupX] = placeOf(chart, "Alpha");
  const [leafX] = placeOf(chart, "a1");
  expect(rootX).toBeLessThan(groupX);
  expect(groupX).toBeLessThan(leafX);
});

test("as a dendrogram, puts every leaf in the last column", () => {
  // Gamma has one leaf; in a tidy tree the leaves line up anyway when the
  // depths are equal, so give one branch an extra level.
  const deep = {
    ...tree,
    children: [
      ...tree.children!,
      { name: "Delta", children: [{ name: "d1", children: [{ name: "d2" }] }] },
    ],
  };
  const tidy = make("tree");
  tidy.update(deep);
  const cluster = make("cluster");
  cluster.update(deep);
  expect(placeOf(tidy, "a1")[0]).toBeLessThan(placeOf(tidy, "d2")[0]);
  expect(placeOf(cluster, "a1")[0]).toBeCloseTo(placeOf(cluster, "d2")[0]);
});

test("writes parents' names before their dots and leaves' after", () => {
  const chart = make();
  chart.update(tree);
  const anchors = Object.fromEntries(
    Array.from(chart.querySelectorAll("g.tree-node text"), (t) => [
      t.textContent,
      t.getAttribute("text-anchor"),
    ]),
  );
  expect(anchors.Alpha).toBe("end");
  expect(anchors.a1).toBe("start");
});

describe("names in a narrow tree", () => {
  // The tree of life at Medium: short leaves sit just before the next
  // column, and their names would run into it.
  const crowded = () => {
    const chart = tidyTree({
      width: 360,
      height: 360,
      ...tidyTreeOptions,
      layout: "tree",
    });
    chart.update(datasets.life.data as TreeNode);
    return chart;
  };
  const names = (chart: Element) =>
    Array.from(chart.querySelectorAll("g.tree-node"), (g) => {
      const t = g.querySelector("text")!;
      const [x, y] = translateOf(g);
      const size = parseFloat(t.style.fontSize);
      return {
        shown: t.getAttribute("display") !== "none",
        size,
        box: textBox(
          x + Number(t.getAttribute("x")),
          y + Number(t.getAttribute("y")),
          t.textContent ?? "",
          size,
          (t.getAttribute("text-anchor") ?? "start") as "start",
        ),
      };
    });

  test("no two shown names overlap", () => {
    const chart = crowded();
    const shown = names(chart).filter((n) => n.shown);
    expect(shown.length).toBeGreaterThan(0);
    for (let i = 0; i < shown.length; i++)
      for (let j = i + 1; j < shown.length; j++)
        expect(overlaps(shown[i].box, shown[j].box)).toBe(false);
    chart.destroy();
  });

  test("a name without room is made smaller, not below the smallest text size", () => {
    const chart = crowded();
    const all = names(chart);
    expect(all.some((n) => n.shown && n.size < nameSize)).toBe(true);
    for (const n of all.filter((n) => n.shown))
      expect(n.size).toBeGreaterThanOrEqual(minTextSize);
    chart.destroy();
  });
});
