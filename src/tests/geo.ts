// src/tests/geo.ts
// Geo data the geo chart tests share: three countries on the world map.
import type { Geo } from "@charts/core/shapes";

export const geo: Geo = {
  unit: "years",
  regions: [
    { id: "076", name: "Brazil", value: 75 },
    { id: "392", name: "Japan", value: 84 },
    { id: "566", name: "Nigeria", value: 54 },
  ],
};

/** The same countries with other values. */
export const changedGeo: Geo = {
  unit: "years",
  regions: [
    { id: "076", name: "Brazil", value: 60 },
    { id: "392", name: "Japan", value: 70 },
    { id: "566", name: "Nigeria", value: 80 },
  ],
};
