import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Store, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { HumanCaptcha } from "@/components/HumanCaptcha";
import { useAuth } from "@/lib/auth";
import { useIsSeller } from "@/lib/useUserRoles";

export const Route = createFileRoute("/sellnow")({
  head: () => ({
    meta: [
      { title: "Sell on Remote Sphere Group — Become a seller" },
      { name: "description", content: "Apply to list your products on the Sphere Store. Sign in to get started — our team approves new sellers." },
      { property: "og:title", content: "Sell on Remote Sphere Group" },
      { property: "og:description", content: "Become an approved seller and start listing your products." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellNowPage,
});

function SellNowPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { isSeller, loading: roleLoading } = useIsSeller();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [captchaOk, setCaptchaOk] = useState(false);

  useEffect(() => {
    if (!authLoading && !roleLoading && user && isSeller) {
      navigate({ to: "/sell" });
    }
  }, [authLoading, roleLoading, user, isSeller, navigate]);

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
    if (error) { setErr(error.message); return; }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-16 grid md:grid-cols-2 gap-12 items-start">
        <section>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border text-xs font-bold uppercase tracking-wider text-muted-foreground mb-5">
            <Store className="size-3.5" /> Seller program
          </div>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-5">
            Sell your products on Remote Sphere Group
          </h1>
          <p className="text-lg text-muted-foreground mb-8">
            Reach our community of remote workers and global buyers. Sign in to request seller access — our admin team reviews every application.
          </p>
          <ul className="space-y-3">
            {[
              "List unlimited products from your dashboard",
              "Manage your own inventory, pricing & media",
              "Get exposure on the Sphere Store catalog",
              "Admin approval keeps the marketplace high-quality",
            ].map((b) => (
              <li key={b} className="flex items-start gap-3">
                <CheckCircle2 className="size-5 text-accent shrink-0 mt-0.5" />
                <span className="font-medium">{b}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground mt-8">
            Already signed in?{" "}
            <Link to="/sell" className="text-accent font-semibold hover:underline">Go to your seller dashboard →</Link>
          </p>
        </section>

        {user ? (
          <aside className="bg-surface border border-border rounded-2xl p-8 space-y-4">
            <h2 className="text-2xl font-bold">You're signed in</h2>
            <p className="text-sm text-muted-foreground">
              Signed in as <b>{user.email}</b>.
            </p>
            {isSeller ? (
              <Link to="/sell" className="inline-flex w-full justify-center bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
                Open seller dashboard
              </Link>
            ) : (
              <div className="space-y-3">
                <p className="text-sm">
                  Your account is not yet an approved seller. Contact our team and an admin will grant you access.
                </p>
                <Link to="/" hash="contact" className="inline-flex w-full justify-center bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
                  Contact us to apply
                </Link>
              </div>
            )}
          </aside>
        ) : (
          <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-8 space-y-5">
            <div>
              <h2 className="text-2xl font-bold">Sign in to continue</h2>
              <p className="text-sm text-muted-foreground mt-1">Use your seller credentials. Don't have an account? Contact our team to get one.</p>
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
            <p className="text-xs text-center text-muted-foreground">
              Need an account? Reach out via the{" "}
              <Link to="/" hash="contact" className="text-accent font-semibold hover:underline">contact form</Link>
              {" "}and we'll set you up.
            </p>
          </form>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
