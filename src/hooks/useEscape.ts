// src/hooks/useEscape.ts
import { useEffect } from "react";

/** Makes the Escape key go to `url`, a part of the page's address from "#". */
export function useEscape(url: string) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.location.hash = url;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [url]);
}
