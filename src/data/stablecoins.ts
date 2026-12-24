// Stablecoins: the chains they sit on, and their supply by month, rounded.
// Source: Coin Metrics community data (https://github.com/coinmetrics/data),
// under CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/): to be
// credited, and not for commercial use. Its public files run to 23 May 2026.
import type { Series } from "@charts/core/shapes";
import { flowsOf } from "./build";

/**
 * Stablecoins and the chains they sit on, in billions of coins, each worth
 * about one US dollar, on 23 May 2026. "Other chains" is a coin's whole
 * supply less the chains the source counts one by one. Ethena USDe and
 * PayPal USD are counted on Ethereum only. Omni is a layer on Bitcoin.
 */
const coinsByChain = [
  ["Tether", "Ethereum", 97.1],
  ["Tether", "Tron", 89.4],
  ["Tether", "Avalanche", 1.8],
  ["Tether", "Bitcoin (Omni)", 0.9],
  ["Tether", "Other chains", 3.8],
  ["USD Coin", "Ethereum", 52.7],
  ["USD Coin", "Avalanche", 0.4],
  ["USD Coin", "Other chains", 19.4],
  ["Ethena USDe", "Ethereum", 4.4],
  ["PayPal USD", "Ethereum", 2.6],
  ["Dai", "Ethereum", 4.4],
  ["TrueUSD", "Ethereum", 0.3],
  ["TrueUSD", "Tron", 0.2],
] as const;

/** The same on 1 May 2024. First Digital USD is counted on Ethereum only. */
const coinsByChain2024 = [
  ["Tether", "Ethereum", 51.0],
  ["Tether", "Tron", 57.8],
  ["Tether", "Avalanche", 1.3],
  ["Tether", "Bitcoin (Omni)", 0.9],
  ["Tether", "Other chains", 1.9],
  ["USD Coin", "Ethereum", 25.5],
  ["USD Coin", "Tron", 0.1],
  ["USD Coin", "Avalanche", 0.5],
  ["USD Coin", "Other chains", 6.5],
  ["First Digital USD", "Ethereum", 4.0],
  ["Dai", "Ethereum", 3.2],
  ["Ethena USDe", "Ethereum", 2.3],
  ["TrueUSD", "Ethereum", 0.4],
  ["TrueUSD", "Tron", 0.1],
  ["PayPal USD", "Ethereum", 0.3],
] as const;

/** The same on 1 May 2022, when Binance USD was the third largest. */
const coinsByChain2022 = [
  ["Tether", "Ethereum", 39.8],
  ["Tether", "Tron", 41.7],
  ["Tether", "Avalanche", 0.7],
  ["Tether", "Bitcoin (Omni)", 1.3],
  ["Tether", "Other chains", 1.9],
  ["USD Coin", "Ethereum", 43.3],
  ["USD Coin", "Tron", 0.4],
  ["USD Coin", "Avalanche", 1.3],
  ["USD Coin", "Other chains", 5.0],
  ["Binance USD", "Ethereum", 17.7],
  ["Dai", "Ethereum", 8.4],
  ["TrueUSD", "Ethereum", 1.1],
  ["TrueUSD", "Tron", 0.2],
] as const;

export const stablecoins = flowsOf(coinsByChain, "billion US$");
export const stablecoins2024 = flowsOf(coinsByChain2024, "billion US$");
export const stablecoins2022 = flowsOf(coinsByChain2022, "billion US$");

/**
 * The supply of six stablecoins, in billions, on the first of each month
 * from May 2025 to May 2026. Ethena USDe and PayPal USD on Ethereum only.
 */
export const stablecoinSupply: Series = {
  x: Array.from({ length: 13 }, (_, month) => new Date(2025, 4 + month, 1)),
  series: [
    {
      name: "Tether",
      values: [
        151.4, 155.9, 159.6, 167.6, 172.6, 178.9, 185.8, 186.7, 189.7, 189.3,
        187.8, 188.7, 193.0,
      ],
    },
    {
      name: "USD Coin",
      values: [
        59.4, 58.2, 59.1, 62.1, 69.6, 72.1, 74.1, 75.8, 73.3, 68.2, 73.1, 74.2,
        74.3,
      ],
    },
    {
      name: "Ethena USDe",
      values: [
        4.7, 5.5, 5.3, 8.6, 12.4, 14.7, 9.3, 7.1, 6.3, 6.6, 6.0, 5.9, 3.9,
      ],
    },
    {
      name: "Dai",
      values: [3.2, 4.0, 3.6, 3.7, 4.6, 4.6, 4.6, 4.4, 4.2, 4.3, 4.2, 4.4, 4.4],
    },
    {
      name: "PayPal USD",
      values: [0.8, 0.7, 0.7, 0.8, 0.9, 1.9, 1.7, 2.8, 2.7, 2.8, 2.9, 2.9, 2.4],
    },
    {
      name: "TrueUSD",
      values: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
    },
  ],
};
