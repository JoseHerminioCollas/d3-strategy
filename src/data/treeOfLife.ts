import type { TreeNode } from "@charts/core/shapes";

/**
 * A much simplified tree of life, with leaves at different depths, from
 * Bacteria one level down to Primates five. Common groupings, not a
 * current classification.
 */
export const treeOfLife: TreeNode = {
  name: "Life",
  children: [
    { name: "Bacteria" },
    { name: "Archaea" },
    {
      name: "Eukaryotes",
      children: [
        {
          name: "Plants",
          children: [
            { name: "Mosses" },
            { name: "Ferns" },
            { name: "Conifers" },
            {
              name: "Flowering plants",
              children: [{ name: "Monocots" }, { name: "Eudicots" }],
            },
          ],
        },
        {
          name: "Fungi",
          children: [
            { name: "Yeasts" },
            { name: "Mushrooms" },
            { name: "Molds" },
          ],
        },
        {
          name: "Animals",
          children: [
            { name: "Sponges" },
            { name: "Jellyfish" },
            { name: "Insects" },
            {
              name: "Vertebrates",
              children: [
                { name: "Fish" },
                { name: "Amphibians" },
                { name: "Reptiles" },
                { name: "Birds" },
                {
                  name: "Mammals",
                  children: [
                    { name: "Primates" },
                    { name: "Rodents" },
                    { name: "Bats" },
                    { name: "Whales" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
