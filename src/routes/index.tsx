import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, HeartPulse, LineChart, ListChecks, NotebookPen } from "lucide-react";
import { useEffect } from "react";

import { BrandMark } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "D-Atlas — Build yourself. Track your evolution." },
      {
        name: "description",
        content: "Track habits, journal daily, log sleep, exercise and reading, and get an honest monthly report built from your own records.",
      },
      { property: "og:title", content: "D-Atlas — Build yourself. Track your evolution." },
      {
        property: "og:description",
        content: "Track habits, journal daily, log sleep, exercise and reading, and get an honest monthly report built from your own records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

const PILLARS = [
  { icon: ListChecks, title: "Habits", text: "Daily check-ins, streaks and weekly and monthly consistency." },
  { icon: NotebookPen, title: "Journal", text: "Achievements, lessons and what to improve, searchable by date." },
  { icon: HeartPulse, title: "Wellness", text: "Sleep, activity and exercise sessions, entered by you." },
  { icon: BookOpen, title: "Reading", text: "Books, pages, sessions and the lessons worth keeping." },
  { icon: LineChart, title: "Growth", text: "Analytics and a written monthly report from your real records." },
];

function Landing() {
  const navigate = useNavigate();

  // Signed-in people skip the introduction and go straight to their dashboard.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/home", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="text-sm font-medium tracking-[0.2em]">D-Atlas</span>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth">Sign in</Link>
          </Button>
        </header>

        <main className="flex flex-1 flex-col justify-center py-14">
          <p className="eyebrow animate-rise">Personal operating system</p>
          <h1 className="font-display animate-rise mt-4 text-6xl leading-[0.95] text-foreground sm:text-7xl">
            Build yourself.
            <br />
            <span className="italic text-primary">Track your evolution.</span>
          </h1>
          <p className="animate-rise mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            One quiet place for your habits, journal, wellness and reading. Every number you see comes from what you actually recorded.
          </p>
          <div className="animate-rise mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-12 rounded-full px-8">
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-8">
              <Link to="/auth">I have an account</Link>
            </Button>
          </div>

          <ul className="mt-14 divide-y divide-border border-y border-border">
            {PILLARS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="reveal-on-scroll grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 py-4">
                <Icon className="mt-0.5 size-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-sm font-medium text-foreground">{title}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </main>

        <footer className="text-xs text-muted-foreground">Your data is private to your account.</footer>
      </div>
    </div>
  );
}
