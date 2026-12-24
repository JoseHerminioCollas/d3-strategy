// Cryptocurrency ecosystems: their largest projects, and which chains
// projects are built for.
// Source: Open Dev Data, by Electric Capital
// (https://github.com/electric-capital/open-dev-data), under CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/), as of 7 December 2026.
// Worked out by replaying its list of changes; counts are rounded.
import type { Graph, TreeNode } from "@charts/core/shapes";

/**
 * Six ecosystems, and in each the five projects with the most code
 * repositories, counting the projects inside them: a project's own name and
 * the source's count of its repositories.
 */
const largestProjects: [
  ecosystem: string,
  projects: [name: string, repositories: number][],
][] = [
  [
    "Bitcoin",
    [
      ["Stacks", 12700],
      ["Core", 2500],
      ["Lightning", 2300],
      ["Rootstock", 960],
      ["Area Layer", 590],
    ],
  ],
  [
    "Ethereum",
    [
      ["Base", 24900],
      ["Arbitrum", 23900],
      ["Optimism", 13400],
      ["Truffle", 8500],
      ["Starknet", 7700],
    ],
  ],
  [
    "Solana",
    [
      ["Anchor Framework", 13300],
      ["Helium", 390],
      ["Lido", 240],
      ["Neon Labs", 230],
      ["NonceGeekDAO", 180],
    ],
  ],
  [
    "Cosmos Network",
    [
      ["Sei Network", 5600],
      ["Osmosis", 2500],
      ["Terra", 1700],
      ["Juno", 690],
      ["Celestia", 650],
    ],
  ],
  [
    "Polkadot Network",
    [
      ["Kusama", 4900],
      ["Moonbeam", 2000],
      ["Substrate IBC", 1000],
      ["Acala", 750],
      ["Astar Network", 670],
    ],
  ],
  [
    "Cardano",
    [
      ["Midnight", 3300],
      ["MLabs", 200],
      ["SingularityNET", 170],
      ["SundaeSwap", 60],
      ["TxPipe", 50],
    ],
  ],
];

/** The ecosystems as a tree, each project with its size as hover text. */
export const ecosystemTree: TreeNode = {
  name: "Ecosystems",
  children: largestProjects.map(([name, projects]) => ({
    name,
    children: projects.map(([project, repositories]) => ({
      name: project,
      description: `${project}: about ${repositories.toLocaleString("en-US")} code repositories`,
    })),
  })),
};

/**
 * Projects listed under at least four of eight large chains (Ethereum,
 * Solana, BNB Chain, Polygon, Arbitrum, Avalanche, Optimism, Base) and with
 * at least 70 code repositories, and those chains. Arbitrum, Optimism and
 * Base are listed under Ethereum themselves, as they are built on it.
 */
const builtFor: Record<string, string[]> = {
  Arbitrum: ["Ethereum"],
  Optimism: ["Ethereum"],
  Base: ["Ethereum"],
  Aragon: ["Ethereum", "Polygon", "Arbitrum", "Base"],
  PoolTogether: ["Ethereum", "Arbitrum", "Optimism", "Base"],
  "yearn.finance": ["Ethereum", "Polygon", "Arbitrum", "Optimism", "Base"],
  "Be Unstoppable": ["Ethereum", "Solana", "BNB Chain", "Avalanche"],
  Compound: ["Ethereum", "Polygon", "Arbitrum", "Optimism", "Base"],
  Rarible: ["Ethereum", "Solana", "Polygon", "Optimism", "Base"],
  Crossmint: ["Ethereum", "Solana", "Polygon", "Arbitrum", "Avalanche"],
  LFJ: ["Ethereum", "BNB Chain", "Polygon", "Arbitrum", "Avalanche"],
  "Crypto.com Chain": ["Ethereum", "BNB Chain", "Polygon", "Optimism"],
  pNetwork: ["Ethereum", "BNB Chain", "Polygon", "Arbitrum"],
  Venly: ["Ethereum", "BNB Chain", "Polygon", "Avalanche"],
};

/** The chains and projects as a graph: a link from each to its chains. */
export const chainProjects: Graph = {
  nodes: [
    ...new Set([...Object.values(builtFor).flat(), ...Object.keys(builtFor)]),
  ].map((id) => ({ id })),
  links: Object.entries(builtFor).flatMap(([source, chains]) =>
    chains.map((target) => ({ source, target })),
  ),
};
