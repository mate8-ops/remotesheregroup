import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import { listMyPurchases, REFUND_WINDOW_DAYS, REFUND_WINDOW_LABEL } from "@/lib/wallet.functions";
import { listMyPurchaseRequests } from "@/lib/purchase-requests.functions";
import { productsStore } from "@/lib/store";
import { PackageOpen, RefreshCw, ImageIcon, Inbox } from "lucide-react";

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [
    { title: "Your Orders — Remote Sphere Group" },
    { name: "description", content: "Review your purchases, custom requests, and delivery updates." },
    { property: "og:title", content: "Your Orders — Remote Sphere Group" },
    { property: "og:description", content: "Track purchases and submitted product requests from your account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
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

type RefundReq = {
  id: string;
  transaction_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  payout_method: string | null;
  admin_note: string | null;
};

function OrdersPage() {
  const fetchPurchases = useServerFn(listMyPurchases);
  const fetchRequests = useServerFn(listMyPurchaseRequests);
  const [items, setItems] = useState<Tx[]>([]);
  const [reqs, setReqs] = useState<RefundReq[]>([]);
  const [pReqs, setPReqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err] = useState<string | null>(null);
  const [msg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [r, pr] = await Promise.all([fetchPurchases(), fetchRequests().catch(() => [])]);
      setItems(r.items as Tx[]);
      setReqs((r.refundRequests ?? []) as RefundReq[]);
      setPReqs(pr as any[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const pendingFor = (txId: string) => reqs.find((r) => r.transaction_id === txId && r.status === "pending");
  const latestFor = (txId: string) => reqs.find((r) => r.transaction_id === txId);

  const isEligible = (tx: Tx) => {
    if (tx.status !== "completed") return false;
    if (pendingFor(tx.id)) return false;
    const ageDays = (Date.now() - new Date(tx.created_at).getTime()) / 86400000;
    return ageDays <= REFUND_WINDOW_DAYS;
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Your orders</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Request a refund within {REFUND_WINDOW_LABEL} of delivery. All refunds are reviewed by our team and processed in 3–10 business days after the item is returned and cleared for refund. See our{" "}
          <Link to="/refund-policy" className="text-accent hover:underline">refund &amp; return policy</Link>.
        </p>

        {msg && <div className="mb-4 p-3 rounded-xl border border-accent/30 bg-accent/5 text-sm">{msg}</div>}
        {err && <div className="mb-4 p-3 rounded-xl border border-destructive/30 bg-destructive/5 text-sm text-destructive">{err}</div>}

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <PackageOpen className="size-10 mx-auto mb-3 text-muted-foreground" />
            <p className="text-lg font-semibold mb-2">No purchases yet</p>
            <Link to="/shop" search={{ cat: undefined }} className="text-accent font-semibold hover:underline">Browse the shop →</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((tx) => {
              const orderItems = (tx.metadata?.items ?? []) as { id: string; qty: number; name: string; image?: string; price?: number }[];
              const ageDays = (Date.now() - new Date(tx.created_at).getTime()) / 86400000;
              const eligible = isEligible(tx);
              const pending = pendingFor(tx.id);
              const latest = latestFor(tx.id);
              return (
                <li key={tx.id} className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold break-words">{tx.description ?? "Order"}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(tx.created_at).toLocaleString()} · Status:{" "}
                        <span className={`font-semibold uppercase tracking-wide ${
                          tx.status === "pending" ? "text-rose-600" :
                          tx.status === "processing" ? "text-orange-500" :
                          tx.status === "completed" ? "text-emerald-600" :
                          tx.status === "refunded" ? "text-accent" : ""
                        }`}>{tx.status}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold">${(Math.abs(tx.amount_cents) / 100).toFixed(2)}</p>
                    </div>
                  </div>
                  {orderItems.length > 0 && (
                    <ul className="grid gap-2 sm:grid-cols-2 mb-3">
                      {orderItems.map((it, i) => {
                        const img = it.image || productsStore.get(it.id)?.image;
                        return (
                          <li key={i} className="flex items-center gap-3 p-2 rounded-xl border border-border bg-background">
                            <div className="size-14 shrink-0 rounded-lg bg-muted overflow-hidden flex items-center justify-center">
                              {img ? (
                                <img src={img} alt={it.name} className="size-full object-cover" loading="lazy" />
                              ) : (
                                <ImageIcon className="size-5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold break-words">{it.name}</p>
                              <p className="text-xs text-muted-foreground">
                                Qty {it.qty}{typeof it.price === "number" ? ` · $${(it.price).toFixed(2)}` : ""}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border">
                    {tx.status === "refunded" ? (
                      <p className="text-xs text-muted-foreground">
                        Refunded to your original payment method.
                      </p>
                    ) : pending ? (
                      <p className="text-xs"><span className="inline-block px-2 py-0.5 rounded-full bg-accent/10 text-accent font-semibold">Refund requested</span> — under review by our team.</p>
                    ) : latest?.status === "rejected" ? (
                      <p className="text-xs text-destructive">Refund declined: {latest.admin_note}</p>
                    ) : eligible ? (
                      <p className="text-xs text-muted-foreground">
                        Refund available for {Math.max(0, Math.ceil(REFUND_WINDOW_DAYS - ageDays))} more day(s).
                      </p>
                    ) : tx.status === "completed" ? (
                      <p className="text-xs text-muted-foreground">Refund window has expired.</p>
                    ) : <span />}
                    {eligible && (
                      <Link
                        to="/refund-request/$transactionId"
                        params={{ transactionId: tx.id }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border font-semibold text-sm hover:bg-muted"
                      >
                        <RefreshCw className="size-4" />
                        Request return / refund
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <h2 className="text-2xl font-bold mt-12 mb-2">Purchase requests</h2>
        <p className="text-sm text-muted-foreground mb-4">
          "Request to buy now" submissions. Our team will follow up with availability and secure checkout details.
        </p>
        {loading ? null : pReqs.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-8 text-center bg-surface">
            <Inbox className="size-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No purchase requests yet.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {pReqs.map((r) => (
              <li key={r.id} className="bg-surface border border-border rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold font-mono text-sm text-accent">{r.id.slice(0, 8).toUpperCase()}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()} · Status: <span className="font-semibold uppercase">{r.status}</span>
                    </p>
                  </div>
                  <p className="text-lg font-bold">${(r.subtotal_cents / 100).toFixed(2)}</p>
                </div>
                <ul className="text-sm text-muted-foreground space-y-0.5">
                  {(r.items as any[]).map((it, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span className="truncate">{it.name} × {it.qty}</span>
                      <span>${(it.price * it.qty).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
