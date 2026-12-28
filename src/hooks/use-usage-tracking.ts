import { rootRouteId, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { track } from "@/lib/usage";

const PING_MS = 60_000;

/** Counts a page view when navigation settles on a new page, and a ping each minute the page is visible and in use. */
export function useUsageTracking() {
  const path = useRouterState({
    select: (s) => {
      const leaf = s.matches.at(-1);
      return s.status === "idle" && leaf && leaf.routeId !== rootRouteId ? leaf.pathname : null;
    },
  });
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (path === null || path === lastPath.current) return;
    lastPath.current = path;
    track("page_view");
  }, [path]);

  useEffect(() => {
    let active = false;
    const mark = () => {
      active = true;
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true, capture: true }));
    const timer = window.setInterval(() => {
      if (!active || document.visibilityState !== "visible") return;
      active = false;
      track("session_ping");
    }, PING_MS);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, mark, { capture: true }));
    };
  }, []);
}
