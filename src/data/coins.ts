// Large coins: Market Capitalization, return, volatility and how closely
// they move together. Rounded, and worked out from daily figures.
// Source: Coin Metrics community data (https://github.com/coinmetrics/data),
// under CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/): to be
// credited, and not for commercial use. Its public files run to 23 May 2026.
import type {
  Graph,
  LabelledValue,
  Matrix,
  Point,
  Records,
  Series,
} from "@charts/core/shapes";
import { rounded } from "./build";

/** The close of the first day of each month from June 2025, then 23 May 2026. */
const dates = [
  ...Array.from({ length: 12 }, (_, month) => new Date(2025, 5 + month, 1)),
  new Date(2026, 4, 23),
];

/**
 * Market Capitalization at each of `dates`, in billions of US dollars: the
 * price of a coin times all the coins its ledger holds, so more than sources
 * that count only coins in circulation. The ten largest, on the last date, of
 * the coins the source gives this for: it has no figures for BNB, Solana or
 * Tron.
 */
export const coinsByMonth: Series = {
  x: dates,
  series: [
    {
      name: "Bitcoin",
      values: [
        2101.6, 2099.3, 2254.4, 2170.6, 2359.4, 2193.8, 1726.3, 1771.0, 1536.9,
        1314.4, 1363.0, 1564.5, 1535.0,
      ],
    },
    {
      name: "Ether",
      values: [
        306.7, 290.2, 421.2, 520.5, 525.4, 469.2, 340.1, 364.1, 275.7, 235.5,
        260.3, 278.9, 257.6,
      ],
    },
    {
      name: "Tether",
      values: [
        156.0, 159.7, 167.5, 172.5, 179.0, 185.7, 186.7, 189.4, 189.2, 187.7,
        188.7, 193.0, 192.8,
      ],
    },
    {
      name: "XRP",
      values: [
        218.1, 217.1, 295.7, 274.8, 294.4, 250.3, 203.4, 187.7, 159.2, 135.1,
        134.8, 138.4, 135.8,
      ],
    },
    {
      name: "USD Coin",
      values: [
        58.2, 59.1, 62.0, 69.5, 72.1, 74.1, 75.8, 73.2, 68.1, 73.1, 74.2, 74.3,
        72.5,
      ],
    },
    {
      name: "Dogecoin",
      values: [
        29.0, 23.6, 30.2, 31.6, 37.5, 28.4, 20.7, 19.3, 15.9, 14.1, 14.2, 16.7,
        15.9,
      ],
    },
    {
      name: "Stellar",
      values: [
        28.2, 23.7, 40.2, 37.3, 41.7, 32.1, 24.6, 21.9, 18.4, 16.2, 17.8, 16.7,
        15.5,
      ],
    },
    {
      name: "Zcash",
      values: [
        0.9, 0.6, 0.6, 0.7, 1.9, 6.7, 5.7, 8.6, 5.0, 3.5, 4.2, 6.4, 10.6,
      ],
    },
    {
      name: "Chainlink",
      values: [
        14.1, 12.9, 16.1, 22.4, 22.6, 17.1, 12.1, 12.6, 9.4, 8.7, 8.9, 9.1, 9.6,
      ],
    },
    {
      name: "Cardano",
      values: [
        24.4, 19.3, 25.5, 28.8, 30.7, 22.1, 14.0, 12.9, 10.4, 10.0, 9.0, 9.1,
        9.0,
      ],
    },
  ],
};

/** The ten coins on the last date, largest first. */
export const largeCoins: LabelledValue[] = coinsByMonth.series.map(
  ({ name, values }) => ({ label: name, value: values[values.length - 1] }),
);

/**
 * Coins whose price floats. For each: its Market Capitalization on the last
 * date in billions of US dollars, then, at each of `dates`, its return over
 * the year before (%) and its volatility over that year (%): the standard
 * deviation of its daily log returns, times the square root of 365.
 */
const coinYears: [
  name: string,
  capitalization: number,
  returns: number[],
  volatilities: number[],
][] = [
  [
    "Bitcoin",
    1535.0,
    [56, 68, 74, 90, 95, 58, -11, -6, -24, -23, -20, -19, -29],
    [49, 49, 48, 45, 44, 44, 43, 42, 42, 46, 44, 42, 42],
  ],
  [
    "Ether",
    257.6,
    [-33, -30, 9, 77, 77, 54, -25, -10, -27, -12, 12, 25, -16],
    [72, 74, 74, 74, 74, 76, 75, 75, 75, 77, 74, 71, 67],
  ],
  [
    "XRP",
    135.8,
    [321, 356, 396, 402, 393, 388, -10, -19, -45, -38, -37, -37, -41],
    [96, 96, 96, 95, 95, 97, 88, 82, 80, 82, 72, 68, 67],
  ],
  [
    "Dogecoin",
    15.9,
    [21, 28, 69, 120, 132, 18, -69, -61, -66, -55, -47, -40, -54],
    [98, 98, 99, 100, 100, 102, 95, 94, 92, 93, 88, 85, 80],
  ],
  [
    "Stellar",
    15.5,
    [152, 146, 285, 294, 322, 228, -58, -51, -55, -50, -38, -42, -48],
    [104, 105, 109, 110, 111, 113, 88, 81, 79, 79, 75, 74, 72],
  ],
  [
    "Zcash",
    10.6,
    [97, 77, 8, 37, 347, 991, 480, 802, 672, 465, 518, 920, 1256],
    [98, 98, 96, 96, 109, 126, 135, 132, 134, 137, 138, 141, 144],
  ],
  [
    "Chainlink",
    9.6,
    [-24, -10, 25, 117, 105, 52, -36, -42, -59, -41, -36, -38, -39],
    [96, 96, 96, 98, 98, 102, 100, 91, 90, 90, 84, 80, 79],
  ],
  [
    "Cardano",
    9.0,
    [52, 35, 82, 141, 141, 71, -66, -61, -68, -58, -63, -65, -67],
    [105, 106, 106, 107, 107, 110, 104, 102, 102, 102, 81, 78, 76],
  ],
  [
    "Bitcoin Cash",
    7.1,
    [-13, 30, 30, 74, 86, 59, -2, 32, 28, 42, 47, 25, -17],
    [79, 79, 78, 76, 76, 76, 75, 74, 72, 75, 70, 66, 65],
  ],
  [
    "Monero",
    7.1,
    [134, 85, 90, 53, 118, 123, 150, 115, 74, 53, 55, 39, -2],
    [64, 63, 63, 64, 65, 67, 71, 64, 73, 78, 79, 79, 78],
  ],
  [
    "Cronos",
    6.9,
    [-5, -13, 50, 242, 155, 101, -47, -38, -37, 2, -32, -24, -27],
    [95, 95, 98, 110, 110, 115, 98, 94, 94, 93, 88, 85, 84],
  ],
  [
    "Litecoin",
    4.1,
    [6, 12, 53, 70, 81, 44, -35, -24, -51, -57, -36, -38, -44],
    [80, 80, 80, 81, 81, 85, 84, 79, 75, 73, 70, 67, 65],
  ],
  [
    "Uniswap",
    3.5,
    [-36, -28, 26, 65, 17, -23, -57, -57, -65, -50, -43, -40, -42],
    [104, 104, 106, 105, 105, 109, 111, 107, 106, 107, 104, 102, 98],
  ],
  [
    "Quant",
    1.9,
    [17, 30, 60, 65, 52, 38, -8, -35, -35, -33, 0, -17, -16],
    [89, 90, 91, 91, 90, 91, 89, 82, 81, 79, 77, 75, 74],
  ],
  [
    "Internet Computer",
    1.4,
    [-59, -42, -44, -35, -46, -56, -71, -71, -69, -64, -58, -53, -50],
    [91, 91, 88, 87, 85, 94, 106, 104, 106, 107, 105, 104, 107],
  ],
  [
    "Ethereum Classic",
    1.4,
    [-42, -31, -8, 16, 6, -12, -61, -53, -62, -55, -52, -50, -51],
    [75, 76, 76, 79, 79, 84, 83, 80, 78, 79, 77, 76, 74],
  ],
  [
    "Aave",
    1.4,
    [137, 164, 120, 151, 97, 57, -18, -53, -58, -41, -41, -47, -66],
    [105, 107, 106, 106, 103, 106, 103, 96, 95, 94, 89, 87, 84],
  ],
  [
    "Algorand",
    1.1,
    [4, 17, 75, 91, 77, 56, -73, -68, -71, -66, -46, -50, -49],
    [105, 105, 108, 109, 109, 112, 99, 94, 90, 89, 85, 84, 83],
  ],
  [
    "Dash",
    0.6,
    [-26, -20, -21, 0, 36, 230, 5, 10, 43, 26, 40, 63, 96],
    [83, 83, 82, 83, 90, 108, 122, 117, 128, 129, 129, 132, 136],
  ],
  [
    "Curve",
    0.6,
    [44, 77, 207, 179, 183, 93, -42, -59, -59, -44, -60, -67, -70],
    [125, 121, 122, 119, 119, 127, 122, 114, 109, 108, 102, 96, 96],
  ],
  [
    "Lido",
    0.3,
    [-65, -65, -42, 15, 5, -14, -68, -66, -80, -76, -63, -57, -59],
    [121, 120, 120, 120, 120, 125, 121, 117, 111, 111, 107, 108, 103],
  ],
  [
    "Decred",
    0.3,
    [-24, 0, 29, 47, 54, 51, 12, 15, 61, 146, 79, 46, 11],
    [83, 81, 80, 78, 77, 81, 117, 115, 119, 120, 121, 119, 119],
  ],
  [
    "Compound",
    0.2,
    [-30, -16, -18, -1, 1, -16, -53, -67, -70, -65, -62, -41, -53],
    [93, 96, 96, 95, 95, 101, 100, 89, 86, 89, 86, 86, 85],
  ],
  [
    "Decentraland",
    0.2,
    [-38, -29, -12, 13, 10, -19, -77, -74, -73, -67, -66, -72, -72],
    [99, 99, 99, 99, 100, 105, 95, 90, 90, 90, 87, 84, 82],
  ],
  [
    "Basic Attention Token",
    0.2,
    [-46, -36, -20, -4, -10, 20, -24, -9, -41, -40, -29, -37, -31],
    [84, 84, 84, 86, 86, 98, 98, 95, 96, 96, 96, 95, 94],
  ],
  [
    "1inch",
    0.1,
    [-56, -57, -30, 5, 2, -30, -58, -62, -61, -62, -54, -55, -59],
    [91, 91, 95, 95, 92, 96, 100, 92, 94, 96, 94, 92, 89],
  ],
  [
    "0x",
    0.1,
    [-54, -42, -34, -9, -18, -37, -75, -71, -72, -64, -58, -61, -59],
    [98, 96, 95, 95, 94, 98, 92, 89, 87, 88, 85, 83, 81],
  ],
  [
    "Synthetix",
    0.1,
    [-76, -72, -65, -48, -11, -27, -80, -78, -77, -65, -60, -57, -60],
    [100, 101, 100, 101, 112, 135, 134, 131, 130, 131, 129, 127, 125],
  ],
];

/**
 * The coins on the last date: volatility, return, Market Capitalization.
 * Zcash is left out: it rose 1,256% in the year, which would press all the
 * others flat against the axis.
 */
export const coinPoints: Point[] = coinYears
  .filter(([name]) => name !== "Zcash")
  .map(([label, size, returns, volatilities]) => ({
    label,
    x: volatilities[dates.length - 1],
    y: returns[dates.length - 1],
    size,
  }));

/**
 * The value of four coins traded a day, in billions of US dollars, on
 * average over each quarter from April 2025 to March 2026.
 */
export const volumeByQuarter: Series = {
  x: ["Apr–Jun", "Jul–Sep", "Oct–Dec", "Jan–Mar"],
  series: [
    { name: "Bitcoin", values: [12.5, 12.9, 16.8, 13.0] },
    { name: "Ether", values: [8.0, 12.8, 10.4, 7.1] },
    { name: "XRP", values: [2.1, 3.7, 2.7, 1.7] },
    { name: "Dogecoin", values: [0.9, 1.6, 1.0, 0.5] },
  ],
};

/** Five of the coins, by volatility at each of `dates`. */
export const coinVolatility: Series = {
  x: dates,
  series: coinYears
    .filter(([name]) =>
      ["Bitcoin", "Ether", "XRP", "Dogecoin", "Zcash"].includes(name),
    )
    .map(([name, , , values]) => ({ name, values })),
};

/**
 * Eight of those coins. For each: the first day of its ledger in the source
 * (XRP's began in 2012, but its first months are lost), then, at each of
 * `dates`, its Market Capitalization in billions of US dollars, the value of
 * it traded a day, in millions of US dollars, on average over the 30 days
 * before, and the share of its coins in circulation (%): the rest are held
 * by those who issue them.
 */
const coinMonths: [
  name: string,
  start: [year: number, month: number, day: number],
  capitalizations: number[],
  volumes: number[],
  circulating: number[],
][] = [
  [
    "Bitcoin",
    [2009, 1, 3],
    [
      2101.6, 2099.3, 2254.4, 2170.6, 2359.4, 2193.8, 1726.3, 1771.0, 1536.9,
      1314.4, 1363.0, 1564.5, 1535.0,
    ],
    [
      13704, 11044, 13377, 13086, 12682, 20475, 17851, 11277, 12866, 15610,
      10924, 8412, 7232,
    ],
    [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  ],
  [
    "Ether",
    [2015, 7, 30],
    [
      306.7, 290.2, 421.2, 520.5, 525.4, 469.2, 340.1, 364.1, 275.7, 235.5,
      260.3, 278.9, 257.6,
    ],
    [
      9902, 7357, 12203, 15559, 11223, 13572, 10302, 7005, 7647, 8587, 5689,
      4229, 3633,
    ],
    [100, 100, 100, 100, 100, 100, 100, 99, 99, 99, 99, 99, 99],
  ],
  [
    "XRP",
    [2013, 1, 1],
    [
      218.1, 217.1, 295.7, 274.8, 294.4, 250.3, 203.4, 187.7, 159.2, 135.1,
      134.8, 138.4, 135.8,
    ],
    [
      2161, 1489, 4542, 3636, 3071, 3284, 2887, 1892, 1854, 2150, 1101, 771,
      726,
    ],
    [59, 59, 59, 59, 60, 60, 60, 61, 61, 61, 61, 62, 62],
  ],
  [
    "Dogecoin",
    [2013, 12, 8],
    [
      29.0, 23.6, 30.2, 31.6, 37.5, 28.4, 20.7, 19.3, 15.9, 14.1, 14.2, 16.7,
      15.9,
    ],
    [1278, 609, 1658, 1461, 1630, 1604, 969, 502, 602, 553, 420, 357, 419],
    [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  ],
  [
    "Stellar",
    [2014, 8, 12],
    [
      28.2, 23.7, 40.2, 37.3, 41.7, 32.1, 24.6, 21.9, 18.4, 16.2, 17.8, 16.7,
      15.5,
    ],
    [140, 98, 551, 242, 144, 189, 129, 71, 91, 64, 46, 44, 47],
    [30, 30, 30, 30, 30, 30, 31, 31, 31, 31, 32, 32, 32],
  ],
  [
    "Bitcoin Cash",
    [2017, 7, 28],
    [8.0, 10.0, 10.6, 10.8, 11.8, 11.1, 10.5, 11.8, 10.3, 8.8, 9.1, 9.0, 7.1],
    [103, 169, 202, 141, 132, 174, 169, 155, 157, 125, 61, 37, 46],
    [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  ],
  [
    "Monero",
    [2014, 4, 18],
    [6.3, 5.6, 5.4, 4.7, 5.7, 6.3, 7.4, 7.6, 7.4, 6.2, 6.1, 6.9, 7.1],
    [89, 68, 97, 74, 66, 123, 121, 80, 123, 58, 53, 60, 71],
    [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  ],
  [
    "Litecoin",
    [2011, 10, 7],
    [6.7, 6.3, 8.1, 8.3, 8.8, 7.7, 6.0, 6.1, 4.5, 4.1, 4.1, 4.3, 4.1],
    [240, 121, 356, 335, 203, 421, 347, 153, 202, 135, 84, 64, 74],
    [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  ],
];

/** A year, in milliseconds. */
const year = 365.25 * 24 * 60 * 60 * 1000;

/** The eight coins on six measures, at one of `dates`, by its index. */
const recordsAt = (at: number): Records => ({
  fields: [
    { name: "Market Capitalization", unit: "billion US$" },
    { name: "Trading volume", unit: "million US$ a day" },
    { name: "Return", unit: "% over a year", change: true },
    { name: "Volatility", unit: "% over a year" },
    { name: "In circulation", unit: "%" },
    { name: "Age", unit: "years" },
  ],
  rows: coinMonths.map(([label, [y, m, d], capital, volumes, circulating]) => {
    const [, , returns, volatilities] = coinYears.find(
      ([name]) => name === label,
    )!;
    const age = (+dates[at] - +new Date(y, m - 1, d)) / year;
    return {
      label,
      values: [
        capital[at],
        volumes[at],
        returns[at],
        volatilities[at],
        circulating[at],
        rounded(age, 1),
      ],
    };
  }),
});

/** The measures on the last date, and on the first, about a year before. */
export const coinRecords = recordsAt(dates.length - 1);
export const coinRecords2025 = recordsAt(0);

/** The ten largest of those coins, in the order of `correlations`. */
const correlated = [
  "Bitcoin",
  "Ether",
  "XRP",
  "Dogecoin",
  "Stellar",
  "Zcash",
  "Chainlink",
  "Cardano",
  "Bitcoin Cash",
  "Monero",
];

/**
 * How closely the coins' prices move together, at each of `dates`: the
 * correlation of their daily log returns over the year before, in %. At 100
 * two coins always move together, at 0 they have nothing to do with each
 * other. One value per pair: the first coin with each after it, then the
 * second with each after it, and so on.
 */
const correlations = [
  [
    80, 55, 80, 46, 44, 71, 69, 74, 40, 55, 75, 48, 48, 78, 71, 73, 42, 58, 74,
    48, 63, 71, 49, 31, 54, 48, 69, 71, 71, 36, 46, 54, 62, 47, 28, 60, 50, 51,
    41, 74, 69, 44, 62, 37, 44,
  ],
  [
    81, 56, 81, 46, 45, 72, 70, 73, 39, 55, 76, 48, 49, 79, 71, 71, 42, 59, 74,
    49, 63, 72, 48, 32, 54, 48, 69, 72, 69, 35, 47, 55, 62, 46, 28, 61, 51, 49,
    43, 74, 68, 45, 61, 38, 41,
  ],
  [
    80, 57, 79, 46, 45, 71, 70, 71, 39, 56, 76, 48, 49, 79, 71, 70, 41, 59, 74,
    48, 66, 73, 47, 33, 53, 47, 69, 72, 68, 34, 45, 55, 62, 44, 29, 62, 51, 47,
    43, 75, 67, 44, 59, 38, 40,
  ],
  [
    78, 60, 79, 50, 46, 69, 70, 69, 37, 60, 76, 51, 52, 78, 72, 68, 38, 61, 75,
    51, 68, 75, 49, 33, 55, 49, 69, 72, 67, 32, 47, 57, 63, 46, 29, 63, 51, 48,
    42, 74, 64, 42, 58, 36, 37,
  ],
  [
    77, 61, 79, 51, 43, 69, 71, 69, 38, 60, 77, 52, 48, 78, 72, 68, 38, 62, 75,
    47, 68, 76, 50, 34, 56, 45, 69, 72, 67, 32, 44, 58, 64, 46, 29, 58, 47, 43,
    41, 74, 64, 42, 58, 35, 37,
  ],
  [
    78, 64, 80, 53, 37, 70, 73, 69, 40, 62, 79, 54, 39, 79, 74, 69, 39, 65, 76,
    40, 71, 77, 52, 36, 58, 37, 73, 76, 68, 36, 38, 60, 66, 48, 31, 48, 38, 37,
    36, 76, 66, 45, 60, 39, 38,
  ],
  [
    82, 74, 80, 71, 36, 73, 78, 66, 46, 71, 86, 70, 35, 80, 79, 67, 43, 75, 82,
    39, 78, 83, 55, 41, 75, 41, 79, 81, 69, 42, 40, 70, 76, 55, 40, 44, 38, 28,
    36, 79, 63, 46, 60, 42, 40,
  ],
  [
    82, 79, 81, 75, 36, 81, 79, 65, 46, 76, 86, 74, 34, 87, 80, 65, 43, 80, 85,
    33, 79, 85, 56, 40, 79, 40, 87, 82, 67, 42, 38, 77, 78, 55, 40, 39, 34, 25,
    31, 82, 65, 43, 57, 38, 35,
  ],
  [
    84, 81, 80, 76, 35, 82, 80, 63, 45, 78, 86, 75, 33, 87, 80, 63, 42, 81, 85,
    31, 82, 87, 55, 37, 80, 38, 88, 83, 65, 37, 35, 80, 79, 54, 36, 38, 32, 22,
    28, 83, 64, 41, 56, 35, 27,
  ],
  [
    85, 84, 79, 77, 40, 83, 80, 67, 51, 80, 86, 77, 36, 88, 81, 64, 46, 81, 85,
    35, 83, 87, 57, 43, 80, 40, 88, 84, 63, 40, 37, 81, 80, 54, 40, 38, 33, 24,
    32, 84, 64, 44, 55, 38, 33,
  ],
  [
    85, 82, 77, 76, 41, 81, 82, 66, 51, 80, 85, 75, 37, 88, 87, 64, 46, 82, 86,
    36, 83, 86, 60, 45, 80, 39, 87, 90, 63, 39, 37, 80, 86, 55, 39, 39, 36, 23,
    32, 90, 62, 43, 61, 42, 33,
  ],
  [
    84, 81, 74, 74, 43, 79, 80, 64, 50, 78, 84, 74, 38, 88, 85, 63, 45, 81, 86,
    37, 82, 85, 58, 45, 78, 40, 86, 89, 61, 39, 37, 80, 86, 53, 38, 39, 37, 24,
    33, 90, 60, 43, 59, 41, 32,
  ],
  [
    86, 82, 75, 74, 44, 79, 80, 63, 50, 80, 84, 73, 39, 88, 85, 63, 46, 81, 86,
    38, 82, 85, 58, 45, 77, 40, 86, 89, 60, 39, 37, 79, 85, 51, 38, 40, 38, 23,
    34, 90, 59, 43, 58, 41, 32,
  ],
];

/** The correlations at one of `dates`, by its index, as a table. */
const correlationsAt = (at: number): Matrix => {
  const values = correlated.map(() => correlated.map(() => 100));
  const pairs = correlations[at][Symbol.iterator]();
  for (let i = 0; i < correlated.length; i++) {
    for (let j = i + 1; j < correlated.length; j++) {
      values[i][j] = values[j][i] = pairs.next().value!;
    }
  }
  return { names: correlated, values };
};

/** Over the year to the last date, and over the year to the first. */
export const coinCorrelations = correlationsAt(dates.length - 1);
export const coinCorrelations2025 = correlationsAt(0);

/** The least correlation, in %, that links two coins in `coinLinks`. */
export const closelyLinked = 80;

/**
 * The coins as a graph: a link between two whose correlation over the year
 * to the last date is `closelyLinked` or more, once, from the larger coin.
 * Zcash, Bitcoin Cash and Monero have no link.
 */
export const coinLinks: Graph = {
  nodes: coinCorrelations.names.map((id) => ({ id })),
  links: coinCorrelations.names.flatMap((source, i) =>
    coinCorrelations.names
      .filter((_, j) => j > i && coinCorrelations.values[i][j] >= closelyLinked)
      .map((target) => ({ source, target })),
  ),
};
