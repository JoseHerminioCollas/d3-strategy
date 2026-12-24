// D3's own modules. Source: d3js.org, for the imports and descriptions.
import type { Graph, TreeNode } from "@charts/core/shapes";

/** D3's modules and the D3 modules each one imports. */
const d3Modules = {
  array: [],
  axis: [],
  brush: ["dispatch", "drag", "interpolate", "selection", "transition"],
  color: [],
  dispatch: [],
  drag: ["dispatch", "selection"],
  ease: [],
  force: ["dispatch", "quadtree", "timer"],
  format: [],
  hierarchy: [],
  interpolate: ["color"],
  path: [],
  quadtree: [],
  scale: ["array", "format", "interpolate", "time", "time-format"],
  selection: [],
  shape: ["path"],
  time: ["array"],
  "time-format": ["time"],
  timer: [],
  transition: [
    "color",
    "dispatch",
    "ease",
    "interpolate",
    "selection",
    "timer",
  ],
  zoom: ["dispatch", "drag", "interpolate", "selection", "transition"],
};

type D3Module = keyof typeof d3Modules;

/** What each of D3's modules does, from its page on d3js.org. */
const d3Descriptions: Record<D3Module, string> = {
  array: "Array manipulation, ordering, searching, summarizing, etc.",
  axis: "Human-readable reference marks for scales.",
  brush: "Select a one- or two-dimensional region using the mouse or touch.",
  color: "Color manipulation and color space conversion.",
  dispatch: "Separate concerns using named callbacks.",
  drag: "Drag and drop SVG, HTML or Canvas using mouse or touch input.",
  ease: "Easing functions for smooth animation.",
  force: "Force-directed graph layout using velocity Verlet integration.",
  format: "Format numbers for human consumption.",
  hierarchy: "Layout algorithms for visualizing hierarchical data.",
  interpolate:
    "Interpolate numbers, colors, strings, arrays, objects, whatever!",
  path: "Serialize Canvas path drawing calls to SVG.",
  quadtree: "Two-dimensional recursive spatial subdivision.",
  scale: "Encodings that map abstract data to visual representation.",
  selection: "Transform the DOM by selecting elements and joining to data.",
  shape: "Graphical primitives for visualization, such as lines and areas.",
  time: "A calculator for humanity's peculiar conventions of time.",
  "time-format": "Parse and format times, inspired by strptime and strftime.",
  timer: "An efficient queue for managing thousands of concurrent animations.",
  transition: "Animated transitions for D3 selections.",
  zoom: "Pan and zoom SVG, HTML or Canvas using mouse or touch input.",
};

/** D3's modules, grouped by what they are for. */
const d3Groups: { name: string; description: string; modules: D3Module[] }[] = [
  {
    name: "Data",
    description: "Summarize, format and parse numbers, dates and times.",
    modules: ["array", "format", "time", "time-format"],
  },
  {
    name: "Scales and color",
    description: "Map data to positions, sizes and colors.",
    modules: ["scale", "color", "interpolate"],
  },
  {
    name: "Shapes and axes",
    description: "Draw lines, areas, arcs and the axes beside them.",
    modules: ["shape", "path", "axis"],
  },
  {
    name: "Layouts",
    description: "Place trees, networks and points.",
    modules: ["hierarchy", "force", "quadtree"],
  },
  {
    name: "Interaction",
    description: "Select elements and respond to the mouse and touch.",
    modules: ["selection", "dispatch", "drag", "brush", "zoom"],
  },
  {
    name: "Animation",
    description: "Move between states over time.",
    modules: ["transition", "ease", "timer"],
  },
];

/** The modules as a graph: a link from each module to each it imports. */
export const d3Graph: Graph = {
  nodes: Object.keys(d3Modules).map((id) => ({ id })),
  links: Object.entries(d3Modules).flatMap(([source, imports]) =>
    imports.map((target) => ({ source, target })),
  ),
};

/** The modules as a tree, by purpose, each a link to its page. */
export const d3Tree: TreeNode = {
  name: "D3",
  href: "https://d3js.org",
  description: "The JavaScript library for bespoke data visualization.",
  children: d3Groups.map(({ name, description, modules }) => ({
    name,
    href: "https://d3js.org/api",
    description,
    children: modules.map((module) => ({
      name: module,
      href: `https://d3js.org/d3-${module}`,
      description: d3Descriptions[module],
    })),
  })),
};
