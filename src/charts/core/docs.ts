// src/charts/core/docs.ts
// Where the D3 functions the charts use are documented, and where the types
// of chart are explained, for the links the registry's `uses` and `readMore`
// make (#35).

/** Each function's page at d3js.org. */
const pages = {
  "Delaunay.from": "d3-delaunay/delaunay#Delaunay_from",
  arc: "d3-shape/arc#arc",
  area: "d3-shape/area#area",
  axisBottom: "d3-axis#axisBottom",
  axisLeft: "d3-axis#axisLeft",
  bin: "d3-array/bin#bin",
  chord: "d3-chord/chord#chord",
  cluster: "d3-hierarchy/cluster#cluster",
  contourDensity: "d3-contour/density#contourDensity",
  curveBasis: "d3-shape/curve#curveBasis",
  curveBumpX: "d3-shape/curve#curveBumpX",
  curveLinearClosed: "d3-shape/curve#curveLinearClosed",
  curveMonotoneX: "d3-shape/curve#curveMonotoneX",
  "delaunay.voronoi": "d3-delaunay/delaunay#delaunay_voronoi",
  deviation: "d3-array/summarize#deviation",
  forceCollide: "d3-force/collide#forceCollide",
  forceLink: "d3-force/link#forceLink",
  forceManyBody: "d3-force/many-body#forceManyBody",
  forceSimulation: "d3-force/simulation#forceSimulation",
  geoGraticule10: "d3-geo/shape#geoGraticule10",
  geoNaturalEarth1: "d3-geo/cylindrical#geoNaturalEarth1",
  geoOrthographic: "d3-geo/azimuthal#geoOrthographic",
  geoPath: "d3-geo/path#geoPath",
  group: "d3-array/group#group",
  hierarchy: "d3-hierarchy/hierarchy#hierarchy",
  interpolateNumber: "d3-interpolate/value#interpolateNumber",
  line: "d3-shape/line#line",
  linkHorizontal: "d3-shape/link#linkHorizontal",
  linkRadial: "d3-shape/radial-link#linkRadial",
  packEnclose: "d3-hierarchy/pack#packEnclose",
  packSiblings: "d3-hierarchy/pack#packSiblings",
  partition: "d3-hierarchy/partition#partition",
  pie: "d3-shape/pie#pie",
  quantileSorted: "d3-array/summarize#quantileSorted",
  ribbon: "d3-chord/ribbon#ribbon",
  rollup: "d3-array/group#rollup",
  scaleBand: "d3-scale/band#scaleBand",
  scaleLinear: "d3-scale/linear#scaleLinear",
  scaleLog: "d3-scale/log#scaleLog",
  scalePoint: "d3-scale/point#scalePoint",
  scaleQuantize: "d3-scale/quantize#scaleQuantize",
  scaleRadial: "d3-scale/linear#scaleRadial",
  scaleSqrt: "d3-scale/pow#scaleSqrt",
  scaleTime: "d3-scale/time#scaleTime",
  stack: "d3-shape/stack#stack",
  stackOffsetWiggle: "d3-shape/stack#stackOffsetWiggle",
  stackOrderInsideOut: "d3-shape/stack#stackOrderInsideOut",
  symbol: "d3-shape/symbol#symbol",
  timeDay: "d3-time#timeDay",
  timeWeek: "d3-time#timeWeek",
  tree: "d3-hierarchy/tree#tree",
  treemap: "d3-hierarchy/treemap#treemap",
} as const;

/** Functions of D3 modules with pages of their own, outside d3js.org. */
const elsewhere = {
  hexbin: "https://github.com/d3/d3-hexbin#hexbin",
  sankey: "https://github.com/d3/d3-sankey#sankey",
  sankeyLinkHorizontal: "https://github.com/d3/d3-sankey#sankeyLinkHorizontal",
} as const;

export type D3Name = keyof typeof pages | keyof typeof elsewhere;

/** The address of a D3 function's documentation. */
export const docsUrl = (name: D3Name): string =>
  name in elsewhere
    ? elsewhere[name as keyof typeof elsewhere]
    : `https://d3js.org/${pages[name as keyof typeof pages]}`;

/** A page that explains a type of chart, `title`, on someone else's site. */
export type ReadMore = { title: string; site: string; url: string };

/** A page of From Data to Viz, such as "graph/density". */
export const dataToViz = (title: string, page: string): ReadMore => ({
  title,
  site: "From Data to Viz",
  url: `https://www.data-to-viz.com/${page}.html`,
});

/** An article of Wikipedia, by its title. */
export const wikipedia = (title: string): ReadMore => ({
  // Without what tells it from others of its name: "Table (information)".
  title: title.replace(/ \(.*\)$/, ""),
  site: "Wikipedia",
  url: `https://en.wikipedia.org/wiki/${title.replace(/ /g, "_")}`,
});
