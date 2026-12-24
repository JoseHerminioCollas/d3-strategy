// What the About page credits: each source, with the data sets from it.
import type { Credit } from "@components/About";
import { sources, type SourceKey } from "./data/sources";
import { datasets } from "./presets";

/** Every source a data set names, in the order of `sources`. */
export const credits: Credit[] = (Object.keys(sources) as SourceKey[])
  .map((key) => ({
    ...sources[key],
    datasets: Object.values(datasets)
      .filter((d) => d.source === key)
      .map((d) => d.label),
  }))
  .filter((c) => c.datasets.length > 0);
