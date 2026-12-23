// The hierarchy map's layout on its own, with no DOM: the code other
// projects copy (README, "Only a layout, for a page drawn at build time").
import {
  hierarchyLayout,
  type HierarchyLayoutOptions,
  type Kind,
  type Placed,
} from "@charts/hierarchy/hierarchyLayout";
import type { TreeNode } from "@charts/core/shapes";
import { describe, expect, it, vi } from "vitest";

const options: HierarchyLayoutOptions = {
  fontSize: 10,
  wrapWidth: 7,
  measure: (text, fontSize) => text.length * fontSize * 0.5,
};

const tree: TreeNode = {
  name: "Root",
  children: [
    { name: "Alpha", children: [{ name: "a1" }, { name: "a2" }] },
    {
      name: "A much longer branch name",
      children: [{ name: "b1" }, { name: "b2" }],
    },
    { name: "Gamma", children: [{ name: "c1" }, { name: "c2" }] },
    { name: "Delta", children: [{ name: "d1" }, { name: "d2" }] },
  ],
};

const allNodes = (groups: { nodes: Placed[] }[]) =>
  groups.flatMap((g) => g.nodes);

describe("hierarchyLayout", () => {
  it("places the root, every branch and every leaf", () => {
    const { root, groups } = hierarchyLayout(tree, options);
    expect(root?.kind).toBe("root");
    expect(root?.x).toBe(0);
    expect(groups.map((g) => g.nodes[0].node.name)).toEqual(
      tree.children!.map((b) => b.name),
    );
    for (const [i, g] of groups.entries()) {
      expect(g.nodes[0].kind).toBe("branch");
      expect(g.nodes.slice(1).map((n) => n.kind)).toEqual(
        tree.children![i].children!.map(() => "leaf"),
      );
    }
  });

  it("asks the host to measure each label with its kind", () => {
    const measure = vi.fn<(text: string, size: number, kind: Kind) => number>(
      (text, size) => text.length * size * 0.5,
    );
    hierarchyLayout(tree, { ...options, measure });
    const kindOf = new Map(
      measure.mock.calls.map(([text, , kind]) => [text, kind]),
    );
    expect(kindOf.get("Root")).toBe("root");
    expect(kindOf.get("Alpha")).toBe("branch");
    expect(kindOf.get("a1")).toBe("leaf");
    // The root is measured at its own, larger size.
    const rootCall = measure.mock.calls.find(([, , kind]) => kind === "root");
    expect(rootCall?.[1]).toBe(options.fontSize * 1.25);
  });

  it("splits the branches in order, the first ones to the right", () => {
    const { groups } = hierarchyLayout(tree, options);
    const sides = groups.map((g) => g.nodes[0].side);
    expect(sides).toEqual([1, 1, -1, -1]);
    for (const n of allNodes(groups)) {
      expect(Math.sign(n.x)).toBe(n.side);
    }
  });

  it("wraps a long branch label onto two lines", () => {
    const { groups } = hierarchyLayout(tree, options);
    const long = groups[1].nodes[0];
    expect(long.lines).toHaveLength(2);
    expect(long.lines.map((l) => l.text).join(" ")).toBe(
      "A much longer branch name",
    );
    expect(groups[0].nodes[0].lines).toHaveLength(1);
  });

  it("gives every node but the root a link from its parent", () => {
    const { root, groups } = hierarchyLayout(tree, options);
    expect(root?.path).toBeUndefined();
    for (const n of allNodes(groups)) {
      expect(n.path).toMatch(/^M/);
    }
  });

  it("keeps every node inside its box and every box inside the bounds", () => {
    const { groups, bounds } = hierarchyLayout(tree, options);
    for (const { box, nodes } of groups) {
      for (const n of nodes) {
        expect(n.y).toBeGreaterThan(box.y);
        expect(n.y).toBeLessThan(box.y + box.height);
        expect(n.x).toBeGreaterThanOrEqual(box.x);
        expect(n.x).toBeLessThanOrEqual(box.x + box.width);
      }
      expect(box.x).toBeGreaterThanOrEqual(-bounds.left);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.right);
      expect(box.y).toBeGreaterThanOrEqual(bounds.top);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.bottom);
    }
  });

  it("keeps the boxes apart", () => {
    const { groups } = hierarchyLayout(tree, options);
    for (const side of [1, -1]) {
      const boxes = groups
        .filter((g) => g.nodes[0].side === side)
        .map((g) => g.box);
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].y).toBeGreaterThanOrEqual(
          boxes[i - 1].y + boxes[i - 1].height,
        );
      }
    }
  });

  it("puts a tree with one branch on the right only", () => {
    const { groups, bounds } = hierarchyLayout(
      { name: "Root", children: [{ name: "Only", children: [{ name: "x" }] }] },
      options,
    );
    expect(groups.map((g) => g.nodes[0].side)).toEqual([1]);
    expect(bounds.right).toBeGreaterThan(bounds.left);
  });

  it("lays out nothing for an empty tree", () => {
    expect(hierarchyLayout({ name: "" }, options)).toEqual({
      groups: [],
      bounds: { left: 0, right: 0, top: 0, bottom: 0 },
    });
  });

  describe("a deeper tree, with leaves at different depths", () => {
    const deep: TreeNode = {
      name: "Life",
      children: [
        { name: "Bacteria" },
        { name: "Archaea" },
        {
          name: "Eukaryotes",
          children: [
            {
              name: "Plants",
              children: [{ name: "Mosses" }, { name: "Ferns" }],
            },
            {
              name: "Animals",
              children: [
                { name: "Insects" },
                {
                  name: "Mammals",
                  children: [{ name: "Primates" }, { name: "Bats" }],
                },
              ],
            },
          ],
        },
      ],
    };
    const { groups, bounds } = hierarchyLayout(deep, options);
    const nodes = allNodes(groups);
    const byName = new Map(nodes.map((n) => [n.node.name, n]));

    it("places every node, a pill for each parent and a dot for each leaf", () => {
      expect(nodes).toHaveLength(11);
      for (const n of nodes) {
        expect(n.kind).toBe(n.node.children ? "branch" : "leaf");
      }
      expect(groups.map((g) => g.nodes.length)).toEqual([1, 1, 9]);
    });

    it("puts each level a column further out", () => {
      const out = (name: string) => Math.abs(byName.get(name)!.x);
      expect(out("Plants")).toBeGreaterThan(out("Eukaryotes"));
      expect(out("Mammals")).toBeGreaterThan(out("Insects"));
      expect(out("Primates")).toBeGreaterThan(out("Mammals"));
    });

    it("keeps nodes in the same column apart", () => {
      for (const side of [1, -1]) {
        const columns = d3Group(
          nodes.filter((n) => n.side === side),
          (n) => Math.round(Math.abs(n.x)),
        );
        for (const column of columns) {
          const ys = column.map((n) => n.y).sort((a, b) => a - b);
          for (let i = 1; i < ys.length; i++) {
            expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(
              options.fontSize * 1.4 - 1e-9,
            );
          }
        }
      }
    });

    it("keeps every node inside its box, and the boxes apart and in bounds", () => {
      for (const { box, nodes } of groups) {
        for (const n of nodes) {
          expect(n.y).toBeGreaterThan(box.y);
          expect(n.y).toBeLessThan(box.y + box.height);
          expect(n.x).toBeGreaterThanOrEqual(box.x);
          expect(n.x).toBeLessThanOrEqual(box.x + box.width);
        }
        expect(box.x).toBeGreaterThanOrEqual(-bounds.left);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.right);
        expect(box.y + box.height).toBeLessThanOrEqual(bounds.bottom);
      }
      for (const side of [1, -1]) {
        const boxes = groups
          .filter((g) => g.nodes[0].side === side)
          .map((g) => g.box);
        for (let i = 1; i < boxes.length; i++) {
          expect(boxes[i].y).toBeGreaterThanOrEqual(
            boxes[i - 1].y + boxes[i - 1].height,
          );
        }
      }
    });
  });
});

/** Items grouped by a key, in the order the keys first appear. */
function d3Group<T>(items: T[], key: (item: T) => number): T[][] {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  }
  return [...groups.values()];
}
