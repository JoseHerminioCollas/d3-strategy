// src/tests/flows.ts
// Flows the flow chart tests share: two sources into three uses.
import type { Flows } from "@charts/core/shapes";

export const flows: Flows = {
  unit: "k$",
  nodes: [
    { id: "Pay" },
    { id: "Gifts" },
    { id: "Rent" },
    { id: "Food" },
    { id: "Savings" },
  ],
  links: [
    { source: "Pay", target: "Rent", value: 40 },
    { source: "Pay", target: "Food", value: 20 },
    { source: "Gifts", target: "Food", value: 5 },
    { source: "Gifts", target: "Savings", value: 15 },
  ],
};

/** The same flows with other amounts. */
export const changedFlows: Flows = {
  ...flows,
  links: [
    { source: "Pay", target: "Rent", value: 30 },
    { source: "Pay", target: "Food", value: 25 },
    { source: "Gifts", target: "Food", value: 10 },
    { source: "Gifts", target: "Savings", value: 5 },
  ],
};
