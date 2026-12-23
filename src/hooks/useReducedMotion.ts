// src/hooks/useReducedMotion.ts
import { useSyncExternalStore } from "react";

/** The system setting asking for less motion. */
const query = "(prefers-reduced-motion: reduce)";

const media = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(query)
    : null;

function subscribe(onChange: () => void) {
  const list = media();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
}

const reduced = () => media()?.matches ?? false;

/**
 * Whether the system asks for less motion (prefers-reduced-motion),
 * following the setting as it changes. False where it can't be read.
 */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, reduced, () => false);
}
