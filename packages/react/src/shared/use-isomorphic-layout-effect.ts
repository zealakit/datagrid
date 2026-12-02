import { useEffect, useLayoutEffect } from "react";

/**
 * React 18 warns when `useLayoutEffect` runs during server rendering. The
 * adapter only needs layout effects in the browser; on the server the effect is
 * a no-op. This keeps SSR output warning-free without changing client behavior.
 */
export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
