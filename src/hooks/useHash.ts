// src/hooks/useHash.ts
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

function subscribe(onChange: () => void) {
  // In a view transition, where the browser has them, so that CSS can move
  // the page that opens or closes (App.css); elsewhere, at once.
  const change = () => {
    if (document.startViewTransition)
      document.startViewTransition(() => flushSync(onChange));
    else onChange();
  };
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

/** The part of the page's address from "#" on, or "", as it changes. */
export function useHash() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
}
