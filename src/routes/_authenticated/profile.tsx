import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, ChevronRight, HeartPulse, LogOut, Smartphone, Watch } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { RewardsCollection } from "@/components/app/rewards";
import { Card, CardTitle, Field, LoadError, LoadingBlocks, PageHeader } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, useUpdateProfile } from "@/lib/data";
import { WELLNESS_SOURCES } from "@/lib/wellness-sources";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — D-Atlas" }, { name: "description", content: "Your D-Atlas account, settings and data sources." }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const profile = useProfile();
  const update = useUpdateProfile();
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (profile.data) setName(profile.data.display_name);
  }, [profile.data]);

  const changePassword = async () => {
    setPwError(null);
    if (next.length < 8) {
      setPwError("Use at least 8 characters for the new password.");
      return;
    }
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
    setPwBusy(false);
    if (error) {
      setPwError(error.message);
      return;
    }
    setCurrent("");
    setNext("");
    toast.success("Password changed");
  };

  return (
    <div>
      <PageHeader eyebrow="Account" title="Profile" />
      {profile.error ? (
        <LoadError error={profile.error} onRetry={() => void profile.refetch()} />
      ) : profile.isLoading || !profile.data ? (
        <LoadingBlocks />
      ) : (
        <div className="space-y-4">
          <Card>
            <CardTitle>Your details</CardTitle>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                update.mutate({ id: profile.data.id, display_name: name.trim() }, { onSuccess: () => toast.success("Name saved") });
              }}
            >
              <Field label="Name" htmlFor="p-name" hint="Shown in your greeting on Home.">
                <Input id="p-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Email" htmlFor="p-email">
                <Input id="p-email" value={user.email} readOnly disabled />
              </Field>
              <Button type="submit" variant="secondary" disabled={update.isPending || name.trim() === profile.data.display_name}>
                {update.isPending ? "Saving…" : "Save name"}
              </Button>
            </form>
          </Card>

          <RewardsCollection />

          <Card className="p-0">
            <ul className="divide-y divide-border">
              {(
                [
                  ["/wellness", "Wellness", "Sleep, activity and exercise", HeartPulse],
                  ["/reading", "Reading", "Books, sessions and lessons", BookOpen],
                ] as const
              ).map(([to, label, text, Icon]) => (
                <li key={to}>
                  <Link to={to} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-accent/40">
                    <Icon className="size-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm">{label}</p>
                      <p className="truncate text-xs text-muted-foreground">{text}</p>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardTitle>Wellness data sources</CardTitle>
            <ul className="space-y-4">
              {WELLNESS_SOURCES.map((s) => (
                <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <Watch className="mt-0.5 size-5 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm">
                      {s.name} <span className={s.available ? "text-success" : "text-muted-foreground"}>· {s.available ? "Active" : "Not available"}</span>
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardTitle>Install on your phone</CardTitle>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <Smartphone className="mt-0.5 size-5 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-sm leading-relaxed text-muted-foreground">
                On Android, open D-Atlas in Chrome, tap the menu (⋮) and choose <span className="text-foreground">Add to Home screen</span> or <span className="text-foreground">Install app</span>. On iPhone, use Share, then Add to Home Screen. It needs an internet connection to load and save.
              </p>
            </div>
          </Card>

          <Card>
            <CardTitle>Change password</CardTitle>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void changePassword();
              }}
            >
              <Field label="Current password" htmlFor="p-current">
                <Input id="p-current" type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
              </Field>
              <Field label="New password" htmlFor="p-new" hint="At least 8 characters. If you signed up with Google or Lovable, use Forgot your password on the sign-in screen to set one first.">
                <Input id="p-new" type="password" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
              {pwError ? (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {pwError}
                </p>
              ) : null}
              <Button type="submit" variant="secondary" disabled={pwBusy}>
                {pwBusy ? "Saving…" : "Change password"}
              </Button>
            </form>
          </Card>

          <Button
            variant="outline"
            className="w-full"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              void (async () => {
                await queryClient.cancelQueries();
                queryClient.clear();
                await supabase.auth.signOut();
                window.sessionStorage.removeItem("lifeos-quote-session");
                void navigate({ to: "/auth", replace: true });
              })();
            }}
          >
            <LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      )}
    </div>
  );
}
