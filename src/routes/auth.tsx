import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { BrandMark, Field } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

type Mode = "signin" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } => (s["mode"] === "signup" ? { mode: "signup" } : {}),
  head: () => ({
    meta: [
      { title: "Sign in — LIFE OS" },
      { name: "description", content: "Sign in or create your LIFE OS account to track habits, journal, wellness and reading." },
      { property: "og:title", content: "Sign in — LIFE OS" },
      { property: "og:description", content: "Sign in or create your LIFE OS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="!size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);

  // Leaves this screen as soon as a session exists, whichever way the person signed in.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/home", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && event !== "PASSWORD_RECOVERY") void navigate({ to: "/home", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (e) setError(e.message === "Email not confirmed" ? "Confirm your email first. Open the link we sent you, then sign in." : e.message);
      } else if (mode === "signup") {
        if (password.length < 8) {
          setError("Use at least 8 characters for your password.");
          return;
        }
        const { data, error: e } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() } },
        });
        if (e) setError(e.message);
        else if (!data.session) setSent("confirm");
      } else {
        const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (e) setError(e.message);
        else setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: "google" | "lovable") => {
    setError(null);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) toast.error("Sign-in didn't complete", { description: result.error.message });
  };

  const titles: Record<Mode, { title: string; text: string; cta: string }> = {
    signin: { title: "Welcome back", text: "Sign in to continue where you left off.", cta: "Sign in" },
    signup: { title: "Create your account", text: "Your records stay private to you.", cta: "Create account" },
    forgot: { title: "Reset your password", text: "We'll email you a link to choose a new one.", cta: "Send reset link" },
  };
  const t = titles[mode];

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-10">
      <Link to="/" className="flex items-center gap-3 self-start">
        <BrandMark />
        <span className="text-sm font-medium tracking-[0.2em]">LIFE OS</span>
      </Link>

      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        {sent ? (
          <div className="animate-rise text-center" role="status">
            <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full border border-border bg-card">
              <MailCheck className="size-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h1 className="font-display text-4xl">Check your email</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              {sent === "confirm"
                ? `We sent a confirmation link to ${email.trim()}. Open it to activate your account, then sign in.`
                : `If an account exists for ${email.trim()}, a link to reset your password is on its way.`}
            </p>
            <Button
              variant="outline"
              className="mt-7 w-full"
              onClick={() => {
                setSent(null);
                setMode("signin");
                setPassword("");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <div className="animate-rise">
            <h1 className="font-display text-4xl">{t.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t.text}</p>

            <form
              className="mt-8 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {mode === "signup" ? (
                <Field label="Name" htmlFor="name">
                  <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" className="h-11" />
                </Field>
              ) : null}
              <Field label="Email" htmlFor="email">
                <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
              </Field>
              {mode !== "forgot" ? (
                <Field label="Password" htmlFor="password" {...(mode === "signup" ? { hint: "At least 8 characters." } : {})}>
                  <Input
                    id="password"
                    type="password"
                    required
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11"
                  />
                </Field>
              ) : null}
              {error ? (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={busy} className="h-11 w-full">
                {busy ? "One moment…" : t.cta}
              </Button>
            </form>

            {mode === "signin" ? (
              <button type="button" className="mt-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => { setMode("forgot"); setError(null); }}>
                Forgot your password?
              </button>
            ) : null}

            {mode !== "forgot" ? (
              <>
                <div className="my-7 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  or
                  <span className="h-px flex-1 bg-border" />
                </div>
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void oauth("google")}
                    className="h-11 w-full gap-2.5 border-[#8E918F] bg-[#131314] px-3 text-sm font-medium leading-5 text-[#E3E3E3] hover:bg-[#1c1c1e] hover:text-[#E3E3E3]"
                  >
                    <GoogleLogo />
                    Continue with Google
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void oauth("lovable")} className="h-11 w-full gap-2.5">
                    <LovableMark className="!size-[18px]" />
                    Continue with Lovable
                  </Button>
                </div>
              </>
            ) : null}

            <p className="mt-8 text-center text-sm text-muted-foreground">
              {mode === "signin" ? "New here?" : mode === "signup" ? "Already have an account?" : "Remembered it?"}{" "}
              <button
                type="button"
                className="text-foreground underline-offset-4 hover:underline"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                }}
              >
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
