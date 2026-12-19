import tidyTree from "@charts/hierarchy/tidyTree";
import { describeChartContract } from "./chartContract";
import { tidyTreeOptions } from "./options";
import { changedTree, emptyTree, translateOf, tree } from "./trees";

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
