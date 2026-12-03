import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import { requestRefund, REFUND_WINDOW_LABEL } from "@/lib/wallet.functions";
import { ArrowLeft, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/refund-request/$transactionId")({
  head: () => ({ meta: [
    { title: "Request a Return or Refund — Remote Sphere Group" },
    { name: "description", content: "Submit a return or refund request for an eligible Remote Sphere Group order." },
    { property: "og:title", content: "Request a Return or Refund — Remote Sphere Group" },
    { property: "og:description", content: "Send a return or refund request for review by the Remote Sphere Group team." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async ({ params }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { redirect: `/refund-request/${params.transactionId}` } });
  },
  component: RefundRequestPage,
});

const REASONS = [
  "Item never arrived",
  "Item arrived damaged",
  "Item not as described",
  "Wrong item received",
  "Quality issue",
  "Changed my mind",
  "Other",
];

function RefundRequestPage() {
  const { transactionId } = Route.useParams();
  const submit = useServerFn(requestRefund);
  const nav = useNavigate();
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agree) {
      setErr("Please confirm you've read the refund & return policy.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const composed = `${reason}${details.trim() ? ` — ${details.trim()}` : ""}`.slice(0, 500);
      await submit({ data: { transactionId, reason: composed } });
      setDone(true);
      setTimeout(() => nav({ to: "/orders" }), 1800);
    } catch (e: any) {
      setErr(e?.message ?? "Could not submit request");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-12">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="size-4" /> Back to orders
        </Link>
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Request return / refund</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Submit your request below. Our team reviews every refund manually and will notify you within 3–10 business days.
          Refunds are issued only to your original payment method after the item is returned and cleared.
          Requests must be submitted within {REFUND_WINDOW_LABEL} of delivery. See our{" "}
          <Link to="/refund-policy" className="text-accent hover:underline">refund &amp; return policy</Link>.
        </p>

        {done ? (
          <div className="bg-surface border border-accent/40 rounded-2xl p-8 text-center">
            <RefreshCw className="size-8 mx-auto mb-3 text-accent" />
            <p className="text-lg font-semibold mb-1">Request submitted</p>
            <p className="text-sm text-muted-foreground">Redirecting you back to your orders…</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-6 space-y-5">
            <div>
              <label className="text-sm font-bold block mb-1.5">Reason</label>
              <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-background border border-border">
                {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-bold block mb-1.5">Additional details (optional)</label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={5}
                maxLength={450}
                placeholder="Tell us more about what happened. Include order condition, photos description, etc."
                className="w-full px-4 py-3 rounded-xl bg-background border border-border resize-none"
              />
              <p className="text-[10px] text-muted-foreground mt-1">{details.length}/450</p>
            </div>
            <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
              <span>I have read and agree to the refund &amp; return policy. I understand items sold as-is are non-returnable unless defective or misrepresented, and that refund processing takes 3–10 business days after the item is returned and cleared.</span>
            </label>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
              <Link to="/orders" className="px-4 py-2 rounded-xl border border-border text-sm font-semibold hover:bg-muted">Cancel</Link>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw className="size-4" />
                {busy ? "Submitting…" : "Submit request"}
              </button>
            </div>
          </form>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
