import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { BookOpen, HeartPulse, Home, LineChart, ListChecks, NotebookPen, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";

import { RewardNotice } from "@/components/app/rewards";
import { BrandMark } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import { adminRoleQuery, useRewards } from "@/lib/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  // The session lives in the browser, so the gate and everything behind it run there.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  component: AppShell,
});

interface NavItem {
  to: "/home" | "/habits" | "/journal" | "/growth" | "/profile" | "/wellness" | "/reading" | "/admin";
  label: string;
  icon: LucideIcon;
}

const PRIMARY: NavItem[] = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/habits", label: "Habits", icon: ListChecks },
  { to: "/journal", label: "Journal", icon: NotebookPen },
  { to: "/growth", label: "Growth", icon: LineChart },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const RAIL: NavItem[] = [
  PRIMARY[0]!,
  PRIMARY[1]!,
  PRIMARY[2]!,
  { to: "/wellness", label: "Wellness", icon: HeartPulse },
  { to: "/reading", label: "Reading", icon: BookOpen },
  PRIMARY[3]!,
  PRIMARY[4]!,
];

const ADMIN: NavItem = { to: "/admin", label: "Admin", icon: ShieldCheck };

function AppShell() {
  const { user } = Route.useRouteContext();
  // Only decides whether the link shows; /admin and its data check the role themselves.
  const isAdmin = useQuery(adminRoleQuery(user.id)).data === true;
  const accent = useRewards().data?.account.accent;
  const rail = isAdmin ? [...RAIL, ADMIN] : RAIL;
  const tabs = isAdmin ? [...PRIMARY, ADMIN] : PRIMARY;

  return (
    <div className="min-h-dvh bg-background" data-accent={accent}>
      <RewardNotice />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-card/40 px-4 py-6 lg:flex">
        <Link to="/home" className="mb-8 flex items-center gap-3 px-2">
          <BrandMark />
          <span className="text-sm font-medium tracking-[0.2em]">D-Atlas</span>
        </Link>
        <nav aria-label="Main" className="space-y-1">
          {rail.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-foreground" }}
            >
              <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs text-muted-foreground">Build yourself. Track your evolution.</p>
      </aside>

      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-2xl px-5 pt-[calc(1.75rem+env(safe-area-inset-top))] pb-safe-nav lg:pt-10 lg:pb-16">
          <div className="animate-rise">
            <Outlet />
          </div>
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className={cn("mx-auto grid max-w-2xl", isAdmin ? "grid-cols-6" : "grid-cols-5")}>
          {tabs.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="group flex flex-col items-center gap-1 py-3 text-[10px] font-medium tracking-wide text-muted-foreground transition-colors"
                activeProps={{ className: "text-primary", "aria-current": "page" }}
              >
                <Icon className="size-5 transition-transform duration-300 group-active:scale-90" strokeWidth={1.5} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
