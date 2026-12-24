import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { BrandMark, Field } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — LIFE OS" },
      { name: "description", content: "Set a new password for your LIFE OS account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a new password — LIFE OS" },
      { property: "og:description", content: "Set a new password for your LIFE OS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (fromLink && session)) setState("ready");
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      setState((cur) => (cur === "ready" ? cur : s.session && fromLink ? "ready" : fromLink ? "checking" : "invalid"));
    });
    const timer = window.setTimeout(() => setState((cur) => (cur === "checking" ? "invalid" : cur)), 6000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async () => {
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setBusy(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) {
      setError(e.message);
      return;
    }
    toast.success("Password updated");
    void navigate({ to: "/home", replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-10">
      <Link to="/" className="flex items-center gap-3 self-start">
        <BrandMark />
        <span className="text-sm font-medium tracking-[0.2em]">LIFE OS</span>
      </Link>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <h1 className="font-display text-4xl">Choose a new password</h1>
        {state === "checking" ? (
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            Checking your reset link…
          </p>
        ) : state === "invalid" ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">This reset link is missing or has expired. Request a new one from the sign-in screen.</p>
            <Button asChild variant="outline" className="mt-7">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </>
        ) : (
          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Field label="New password" htmlFor="new-password" hint="At least 8 characters.">
              <Input id="new-password" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
            </Field>
            {error ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={busy} className="h-11 w-full">
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
