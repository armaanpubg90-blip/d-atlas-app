import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import {
  dailySeries,
  engagementRows,
  formatDuration,
  kpis,
  parseSummary,
  resolveRange,
  type AdminSummary,
} from "@/lib/admin-stats";
import {
  countedPath,
  isCountedHost,
  nextSession,
  referrerHost,
  SESSION_IDLE_MS,
} from "@/lib/usage";
import { routeTree } from "@/routeTree.gen";

const none: AdminSummary = {
  visitors: 0,
  pageviews: 0,
  sessions: 0,
  signed_in_sessions: 0,
  avg_session_seconds: null,
  events: {},
  referrers: [],
  pages: [],
  daily: [],
};
const some: AdminSummary = {
  ...none,
  visitors: 2,
  pageviews: 5,
  sessions: 3,
  signed_in_sessions: 1,
  avg_session_seconds: 65,
  daily: [{ day: "2026-12-26", visitors: 2, pageviews: 5 }],
};

describe("admin dashboard", () => {
  it("sits behind the sign-in gate", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/admin").map((m) => m.routeId)).toEqual([
      "__root__",
      "/_authenticated",
      "/_authenticated/admin",
    ]);
  });

  it("shows no numbers, rather than zeros, when nothing was recorded", () => {
    expect(Object.values(kpis(none)).every((v) => v === null)).toBe(true);
    expect(kpis(some)).toMatchObject({ visitors: 2, engagement: 0 });
  });

  it("tells quiet days apart from days before counting began", () => {
    expect(
      dailySeries(some, "2026-12-25", "2026-12-27", "2026-12-26").map((d) => d.pageviews),
    ).toEqual([null, 5, 0]);
  });

  it("covers whole ranges including today and rejects impossible custom dates", () => {
    expect(resolveRange("7d", "2026-12-28")).toEqual({ from: "2026-12-22", to: "2026-12-28" });
    expect(resolveRange("custom", "2026-12-28", "2026-12-01", "2026-12-05")).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
    });
    expect(resolveRange("custom", "2026-12-28", "2026-12-05", "2026-12-01")).toBeNull();
    expect(resolveRange("custom", "2026-12-28", "2026-02-30", "2026-12-01")).toBeNull();
    expect(resolveRange("custom", "2026-12-28", "2026-12-05", "2026-12-29")).toBeNull();
    expect(resolveRange("custom", "2026-12-28")).toBeNull();
  });

  it("refuses a malformed summary instead of filling gaps", () => {
    expect(() => parseSummary({ visitors: 3 })).toThrow();
  });

  it("orders engagement and formats durations", () => {
    expect(engagementRows({ ...some, events: { sleep_logged: 2 } })).toEqual([
      { label: "Sleep logged", count: 2 },
      { label: "Habits completed", count: 0 },
    ]);
    expect([null, 0, 65, 120, 3725].map(formatDuration)).toEqual([
      "–",
      "0s",
      "1m 5s",
      "2m",
      "1h 2m",
    ]);
  });
});

describe("usage counting", () => {
  it("counts only the published site", () => {
    expect(isCountedHost("d-atlas-app.lovable.app")).toBe(true);
    for (const h of [
      "localhost",
      "127.0.0.1",
      "id-preview--ac3afe19.lovable.app",
      "id-preview-6--ac3afe19.lovable.app",
      "preview--d-atlas-app.lovable.app",
      "ac3afe19.lovableproject.com",
      "live--ac3afe19.team.lovable.app",
    ])
      expect(isCountedHost(h)).toBe(false);
  });

  it("keeps only the host of an external referrer", () => {
    expect(referrerHost("https://www.Instagram.com/p/abc?user=me", "d-atlas-app.lovable.app")).toBe(
      "www.instagram.com",
    );
    expect(
      referrerHost("https://d-atlas-app.lovable.app/auth", "d-atlas-app.lovable.app"),
    ).toBeNull();
    expect(referrerHost("", "d-atlas-app.lovable.app")).toBeNull();
  });

  it("skips the owner's dashboard and unexpected paths", () => {
    expect(countedPath("/home")).toBe("/home");
    expect(countedPath("/admin")).toBeNull();
    expect(countedPath("/me@example.com")).toBeNull();
  });

  it("starts a new visit only after 30 idle minutes", () => {
    const id = "0123456789abcdef";
    const fresh = () => "fedcba9876543210";
    expect(nextSession(`${id}|1000`, 1000 + SESSION_IDLE_MS - 1, fresh)).toEqual({
      id,
      isNew: false,
    });
    expect(nextSession(`${id}|1000`, 1000 + SESSION_IDLE_MS, fresh)).toEqual({
      id: fresh(),
      isNew: true,
    });
    expect(nextSession(null, 1000, fresh).isNew).toBe(true);
    expect(nextSession(id, 1000, fresh).isNew).toBe(true);
  });
});
