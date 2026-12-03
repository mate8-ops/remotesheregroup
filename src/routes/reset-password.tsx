import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset Password — Remote Sphere Group" },
    { name: "description", content: "Choose a new password for your Remote Sphere Group account." },
    { property: "og:title", content: "Reset Password — Remote Sphere Group" },
    { property: "og:description", content: "Securely set a new password for your account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Supabase parses the recovery token from the URL hash on load.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 6) return setMsg({ ok: false, text: "Password must be at least 6 characters." });
    if (pw !== pw2) return setMsg({ ok: false, text: "Passwords do not match." });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: "Password updated. You can now sign in." });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <form onSubmit={onSubmit} className="w-full max-w-md bg-surface border border-border rounded-2xl p-8 space-y-5">
          <div>
            <h1 className="text-3xl font-bold">Set a new password</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {ready ? "Choose a new password for your account." : "Open this page from the link in your reset email."}
            </p>
          </div>
          {msg && <div className={`text-sm px-3 py-2 rounded-lg ${msg.ok ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive"}`}>{msg.text}</div>}
          <input type="password" disabled={!ready} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className="w-full px-4 py-3 rounded-xl bg-background border border-border" required minLength={6} />
          <input type="password" disabled={!ready} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Confirm new password" className="w-full px-4 py-3 rounded-xl bg-background border border-border" required minLength={6} />
          <button type="submit" disabled={!ready || busy} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60">
            {busy ? "Updating…" : "Update password"}
          </button>
          <p className="text-sm text-center text-muted-foreground">
            <Link to="/login" search={{ redirect: "/shop" }} className="text-accent font-semibold hover:underline">Back to sign in</Link>
          </p>
        </form>
      </main>
      <ShopFooter />
    </div>
  );
}
