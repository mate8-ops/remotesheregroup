import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { HumanCaptcha } from "@/components/HumanCaptcha";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : "/shop",
  }),
  head: () => ({ meta: [
    { title: "Sign in — Remote Sphere Group" },
    { name: "description", content: "Sign in to your Remote Sphere Group account." },
    { property: "og:title", content: "Sign in — Remote Sphere Group" },
    { property: "og:description", content: "Access your Remote Sphere Group account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();
  
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [captchaOk, setCaptchaOk] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!captchaOk) { setErr("Please complete the human verification."); return; }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    });
    setLoading(false);
    if (error) {
      setErr(error.message);
      return;
    }
    window.location.href = redirect || "/shop";
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <form onSubmit={onSubmit} className="w-full max-w-md bg-surface border border-border rounded-2xl p-8 space-y-5">
          <div>
            <h1 className="text-3xl font-bold">Welcome back</h1>
            <p className="text-sm text-muted-foreground mt-1">Sign in to continue.</p>
          </div>
          {err && <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{err}</div>}
          <label className="block text-sm">
            <span className="font-semibold">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Password</span>
            <div className="relative mt-1">
              <input
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 py-3 pr-12 rounded-xl bg-background border border-border"
                required
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-foreground hover:text-foreground"
              >
                {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </label>
          <HumanCaptcha verified={captchaOk} onChange={setCaptchaOk} />
          <button
            type="submit"
            disabled={loading || !captchaOk}
            className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
          <button
            type="button"
            onClick={async () => {
              const email = form.email.trim();
              if (!email) { setErr("Enter your email above first."); return; }
              setErr(null);
              const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
              });
              if (error) setErr(error.message);
              else setErr("Reset link sent — check your email.");
            }}
            className="block w-full text-center text-xs font-semibold text-accent hover:underline"
          >
            Forgot password?
          </button>
        </form>
      </main>
      <ShopFooter />
    </div>
  );
}
