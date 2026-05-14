import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import { listMyPurchases, requestRefund, REFUND_WINDOW_DAYS, REFUND_WINDOW_LABEL } from "@/lib/wallet.functions";
import { PackageOpen, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [{ title: "Your orders — RemoteSpheregroup" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { redirect: "/orders" } });
  },
  component: OrdersPage,
});

type Tx = {
  id: string;
  amount_cents: number;
  status: string;
  description: string | null;
  created_at: string;
  metadata: any;
};

function OrdersPage() {
  const fetchPurchases = useServerFn(listMyPurchases);
  const refund = useServerFn(requestRefund);
  const [items, setItems] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetchPurchases();
      setItems(r.items as Tx[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onRefund = async (id: string) => {
    if (!confirm(`Request a refund for this order? Funds return to your wallet balance.`)) return;
    setBusyId(id);
    setErr(null);
    setMsg(null);
    try {
      const r = await refund({ data: { transactionId: id } });
      setMsg(`Refund processed. New wallet balance: $${(r.balance_cents / 100).toFixed(2)}`);
      await load();
    } catch (e: any) {
      setErr(e?.message ?? "Could not process refund");
    } finally {
      setBusyId(null);
    }
  };

  const isEligible = (tx: Tx) => {
    if (tx.status !== "completed") return false;
    const ageDays = (Date.now() - new Date(tx.created_at).getTime()) / 86400000;
    return ageDays <= REFUND_WINDOW_DAYS;
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Your orders</h1>
        <p className="text-sm text-muted-foreground mb-8">
          View past purchases and request a refund within {REFUND_WINDOW_LABEL} of delivery. See our{" "}
          <Link to="/refund-policy" className="text-accent hover:underline">refund policy</Link>.
        </p>

        {msg && <div className="mb-4 p-3 rounded-xl border border-accent/30 bg-accent/5 text-sm">{msg}</div>}
        {err && <div className="mb-4 p-3 rounded-xl border border-destructive/30 bg-destructive/5 text-sm text-destructive">{err}</div>}

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <PackageOpen className="size-10 mx-auto mb-3 text-muted-foreground" />
            <p className="text-lg font-semibold mb-2">No purchases yet</p>
            <Link to="/shop" className="text-accent font-semibold hover:underline">Browse the shop →</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((tx) => {
              const items = (tx.metadata?.items ?? []) as { id: string; qty: number; name: string }[];
              const ageDays = (Date.now() - new Date(tx.created_at).getTime()) / 86400000;
              const eligible = isEligible(tx);
              return (
                <li key={tx.id} className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{tx.description ?? "Order"}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(tx.created_at).toLocaleString()} · Status:{" "}
                        <span className={tx.status === "refunded" ? "text-accent" : "font-semibold"}>{tx.status}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold">${(Math.abs(tx.amount_cents) / 100).toFixed(2)}</p>
                    </div>
                  </div>
                  {items.length > 0 && (
                    <ul className="text-sm text-muted-foreground mb-3 space-y-0.5">
                      {items.map((it, i) => (
                        <li key={i}>· {it.name} × {it.qty}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border">
                    {tx.status === "refunded" ? (
                      <p className="text-xs text-muted-foreground">This order has been refunded to your wallet.</p>
                    ) : eligible ? (
                      <p className="text-xs text-muted-foreground">
                        Refund available for {Math.max(0, Math.ceil(REFUND_WINDOW_DAYS - ageDays))} more day(s).
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">Refund window has expired.</p>
                    )}
                    {eligible && (
                      <button
                        disabled={busyId === tx.id}
                        onClick={() => onRefund(tx.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border font-semibold text-sm hover:bg-muted disabled:opacity-60"
                      >
                        <RefreshCw className="size-4" />
                        {busyId === tx.id ? "Processing…" : "Request refund"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
