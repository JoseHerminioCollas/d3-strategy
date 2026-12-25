// Where the data sets come from, for the About page. Each data set in
// src/presets.ts names one of these, so a new one's credit appears with it. Names are
// written in full, not abbreviated: they are for people to read.

export type Source = {
  name: string;
  url?: string;
  /** The license the data is shared under, where it has one. */
  license?: { name: string; url: string };
  /** What the figures are, and what was done to them. */
  note: string;
};

/** In the order the About page lists them. */
export const sources = {
  d3: {
    name: "D3 (Data-Driven Documents)",
    url: "https://d3js.org",
    license: {
      name: "Internet Systems Consortium License",
      url: "https://github.com/d3/d3/blob/main/LICENSE",
    },
    note: "D3's own modules, what they are for and which ones they import.",
  },
  coinMetrics: {
    name: "Coin Metrics community data",
    url: "https://github.com/coinmetrics/data",
    license: {
      name: "Creative Commons Attribution-NonCommercial 4.0 International",
      url: "https://creativecommons.org/licenses/by-nc/4.0/",
    },
    note: "Daily figures to 23 May 2026, rounded. Returns, volatility, correlations and amounts on other chains are worked out from them. Not for commercial use.",
  },
  openDevData: {
    name: "Open Dev Data, by Electric Capital",
    url: "https://github.com/electric-capital/open-dev-data",
    license: {
      name: "Creative Commons Attribution 4.0 International",
      url: "https://creativecommons.org/licenses/by/4.0/",
    },
    note: "Its list of ecosystems and projects on 7 December 2026. The projects shown are picked by their number of code repositories, which is rounded.",
  },
  worldBank: {
    name: "World Bank, World Development Indicators",
    url: "https://datatopics.worldbank.org/world-development-indicators/",
    license: {
      name: "Creative Commons Attribution 4.0 International",
      url: "https://creativecommons.org/licenses/by/4.0/",
    },
    note: "Life expectancy at birth in about 2022, and people using the internet and living in towns and cities in 2024, all rounded. The internet figures are from the International Telecommunication Union, the other two mainly from the United Nations.",
  },
  approximate: {
    name: "Approximate figures",
    note: "Rounded figures and common groupings, to show a pattern, not to cite.",
  },
  madeUp: {
    name: "Made up",
    note: "Numbers invented for this demo.",
  },
} satisfies Record<string, Source>;

export type SourceKey = keyof typeof sources;
