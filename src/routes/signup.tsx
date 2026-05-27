import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { HumanCaptcha } from "@/components/HumanCaptcha";

export const Route = createFileRoute("/signup")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : "/shop",
  }),
  head: () => ({ meta: [{ title: "Create account — Remote Sphere Group" }] }),
  component: SignupPage,
});

const schema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100),
    email: z.string().trim().email("Enter a valid email").max(255),
    password: z.string().min(6, "Use at least 6 characters").max(128),
    confirmPassword: z.string().min(6, "Confirm your password").max(128),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function SignupPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", password: "", confirmPassword: "" });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [captchaOk, setCaptchaOk] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!captchaOk) { setErr("Please complete the human verification."); return; }
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErr(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirect}`,
        data: { full_name: parsed.data.fullName },
      },
    });
    if (error) {
      setLoading(false);
      setErr(error.message);
      return;
    }
    // Auto sign-in after signup (auto-confirm is enabled)
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setLoading(false);
    if (signInErr) {
      setErr("Account created. Please sign in.");
      navigate({ to: "/login", search: { redirect } });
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
            <h1 className="text-3xl font-bold">Create your account</h1>
            <p className="text-sm text-muted-foreground mt-1">Sign up to apply for jobs and check out from the shop.</p>
          </div>
          {err && <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{err}</div>}
          <label className="block text-sm">
            <span className="font-semibold">Full name</span>
            <input
              type="text"
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border"
              required
            />
          </label>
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
                autoComplete="new-password"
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
          <label className="block text-sm">
            <span className="font-semibold">Confirm password</span>
            <div className="relative mt-1">
              <input
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                className="w-full px-4 py-3 pr-12 rounded-xl bg-background border border-border"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-foreground hover:text-foreground"
              >
                {showConfirm ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </label>
          <HumanCaptcha verified={captchaOk} onChange={setCaptchaOk} />
          <button
            type="submit"
            disabled={loading || !captchaOk}
            className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
          <p className="text-sm text-center text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" search={{ redirect }} className="text-accent font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </main>
      <ShopFooter />
    </div>
  );
}
