import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { setAccessKeyAsOwner } from "@/lib/admin.functions";
import { setAdminKey } from "@/lib/store";

export const Route = createFileRoute("/uradmin/reset-key")({
  head: () => ({ meta: [
    { title: "Reset Admin Access Key — Remote Sphere Group" },
    { name: "description", content: "Reset the Remote Sphere Group admin access key after verifying the registered owner account." },
    { property: "og:title", content: "Reset Admin Access Key — Remote Sphere Group" },
    { property: "og:description", content: "Securely reset admin access for Remote Sphere Group." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ResetKeyPage,
});

function ResetKeyPage() {
  const [ready, setReady] = useState(false);
  const [k, setK] = useState("");
  const [k2, setK2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const setKey = useServerFn(setAccessKeyAsOwner);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (k.length < 4) return setMsg({ ok: false, text: "Key must be at least 4 characters." });
    if (k !== k2) return setMsg({ ok: false, text: "Keys do not match." });
    setBusy(true);
    try {
      await setKey({ data: { newKey: k } });
      setAdminKey(k);
      setMsg({ ok: true, text: "Access key updated. You can now use it to sign in." });
      setK(""); setK2("");
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message ?? "Failed to set new access key." });
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
      <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-8 w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Reset admin access key</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {ready ? "Set a new access key. Only the registered owner can do this." : "Open this page from the reset link in your email."}
          </p>
        </div>
        {msg && <div className={`text-sm px-3 py-2 rounded-lg ${msg.ok ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive"}`}>{msg.text}</div>}
        <input type="password" disabled={!ready} value={k} onChange={(e) => setK(e.target.value)} placeholder="New access key (min 4)" minLength={4} required className="w-full px-4 py-3 rounded-xl bg-background border border-border" />
        <input type="password" disabled={!ready} value={k2} onChange={(e) => setK2(e.target.value)} placeholder="Confirm new access key" minLength={4} required className="w-full px-4 py-3 rounded-xl bg-background border border-border" />
        <button type="submit" disabled={!ready || busy} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold disabled:opacity-60">
          {busy ? "Updating…" : "Update access key"}
        </button>
        <Link to="/uradmin" className="block text-center text-xs text-muted-foreground hover:text-accent">← Back to admin</Link>
      </form>
    </div>
  );
}
