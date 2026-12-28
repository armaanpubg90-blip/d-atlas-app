import { supabase } from "@/integrations/supabase/client";

/**
 * Anonymous usage counts for the admin dashboard. An event carries a random visitor id, a random session id,
 * the page's path and the referring site's host. Never add names, emails, account ids or anything a user wrote or logged.
 */
export type UsageEvent = "page_view" | "session_ping" | "habit_completed" | "sleep_logged";

const VISITOR_KEY = "d-atlas-visitor";
const SESSION_KEY = "d-atlas-session";
/** A visit ends after this long without an event. */
export const SESSION_IDLE_MS = 30 * 60_000;

const ID = /^[A-Za-z0-9-]{16,40}$/;
const PATH = /^\/[a-z0-9/-]{0,60}$/;

/** Previews and local runs share the live database, so only the published site is counted. */
export function isCountedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "[::1]" || /^[\d.]+$/.test(host)) return false;
  if (/(^|\.)lovableproject(-dev)?\.com$/.test(host)) return false;
  return !/^((id-)?preview(-[a-z0-9]+)?--|live--|project--[0-9a-f-]+-dev\.)/.test(host);
}

/** The owner's own dashboard and unexpected paths are not counted. */
export const countedPath = (path: string): string | null =>
  PATH.test(path) && path !== "/admin" ? path : null;

/** Host of the external site the visitor came from; null for direct visits and links within the app. */
export function referrerHost(referrer: string, ownHost: string): string | null {
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return host !== ownHost.toLowerCase() && /^[a-z0-9.-]{1,100}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** Continues the stored visit ("id|last event time"), or starts a new one when it is missing, malformed or idle too long. */
export function nextSession(
  stored: string | null,
  now: number,
  newId: () => string,
): { id: string; isNew: boolean } {
  const [id = "", last = ""] = (stored ?? "").split("|");
  const age = now - Number(last || Number.NaN);
  return ID.test(id) && age >= 0 && age < SESSION_IDLE_MS
    ? { id, isNew: false }
    : { id: newId(), isNew: true };
}

const asksNotToBeTracked = (): boolean =>
  navigator.doNotTrack === "1" ||
  ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl === true);

/** Records one event. Never throws and never delays the app: a lost count is not worth an error on screen. */
export function track(event: UsageEvent): void {
  if (
    typeof window === "undefined" ||
    !isCountedHost(window.location.hostname) ||
    asksNotToBeTracked()
  )
    return;
  const path = countedPath(window.location.pathname);
  if (path === null) return;
  try {
    const newId = () => crypto.randomUUID();
    const saved = localStorage.getItem(VISITOR_KEY) ?? "";
    const visitor = ID.test(saved) ? saved : newId();
    if (visitor !== saved) localStorage.setItem(VISITOR_KEY, visitor);
    const now = Date.now();
    const session = nextSession(localStorage.getItem(SESSION_KEY), now, newId);
    localStorage.setItem(SESSION_KEY, `${session.id}|${now}`);
    void supabase
      .from("analytics_events")
      .insert({
        event_name: event,
        visitor_id: visitor,
        session_id: session.id,
        path,
        referrer_host: session.isNew
          ? referrerHost(document.referrer, window.location.hostname)
          : null,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // Storage is blocked: without a stable id the visit can't be counted correctly, so it isn't counted.
  }
}
