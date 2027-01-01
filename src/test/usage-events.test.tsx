import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  track: vi.fn(),
  result: { error: null as { message: string; code?: string } | null },
}));

vi.mock("@/lib/usage", () => ({ track: mocks.track }));
vi.mock("@/integrations/supabase/client", () => {
  const write = () =>
    Object.assign(Promise.resolve(mocks.result), {
      eq: () => write(),
    });
  return {
    supabase: { from: () => ({ upsert: write, insert: write, update: write, delete: write }) },
  };
});

import { useSaveSleep, useToggleCompletion } from "@/lib/data";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const night = { sleep_date: "2026-12-28", hours: 8 };

beforeEach(() => {
  mocks.track.mockClear();
  mocks.result = { error: null };
});

describe("engagement counting", () => {
  it("refuses a duplicate sleep date without counting another night", async () => {
    mocks.result = { error: { message: "duplicate", code: "23505" } };
    const { result } = renderHook(() => useSaveSleep(), { wrapper });
    await expect(result.current.mutateAsync(night)).rejects.toThrow("Sleep is already logged for that date");
    expect(mocks.track).not.toHaveBeenCalled();
  });
  it("counts a habit once its completion is saved, and not when it is unticked", async () => {
    const { result } = renderHook(() => useToggleCompletion(), { wrapper });
    await result.current.mutateAsync({ habitId: "h", day: "2026-12-28", done: true });
    expect(mocks.track.mock.calls).toEqual([["habit_completed"]]);
    await result.current.mutateAsync({ habitId: "h", day: "2026-12-28", done: false });
    expect(mocks.track).toHaveBeenCalledTimes(1);
  });

  it("counts a new night of sleep but not an edit", async () => {
    const { result } = renderHook(() => useSaveSleep(), { wrapper });
    await result.current.mutateAsync(night);
    expect(mocks.track.mock.calls).toEqual([["sleep_logged"]]);
    await result.current.mutateAsync({ ...night, id: "s" });
    expect(mocks.track).toHaveBeenCalledTimes(1);
  });

  it("counts nothing when saving fails", async () => {
    mocks.result = { error: { message: "offline" } };
    const habit = renderHook(() => useToggleCompletion(), { wrapper });
    const sleep = renderHook(() => useSaveSleep(), { wrapper });
    habit.result.current.mutate({ habitId: "h", day: "2026-12-28", done: true });
    sleep.result.current.mutate(night);
    await waitFor(() => {
      expect(habit.result.current.isError).toBe(true);
      expect(sleep.result.current.isError).toBe(true);
    });
    expect(mocks.track).not.toHaveBeenCalled();
  });
});
