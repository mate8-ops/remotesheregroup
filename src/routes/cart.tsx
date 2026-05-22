import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { cart, type CartItem } from "@/lib/cart";
import { Trash2, Wallet as WalletIcon, CreditCard, Loader2 } from "lucide-react";
import { getMyWallet, payWithBalance, recordManualOrder } from "@/lib/wallet.functions";
import { settingsStore } from "@/lib/store";
import { RequestModal } from "@/routes/shop.$productId";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Your cart — Remote Sphere Group" }, { name: "robots", content: "noindex" }] }),
  component: CartPage,
});

function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>([]);
  const uid = user?.id ?? "guest";
  const fetchWallet = useServerFn(getMyWallet);
  const pay = useServerFn(payWithBalance);
  const recordOrder = useServerFn(recordManualOrder);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<"wallet" | "stripe">("stripe");
  const [stripeStatus, setStripeStatus] = useState<"idle" | "loading" | "failed">("idle");
  const [showRequest, setShowRequest] = useState(false);

  useEffect(() => {
    const sync = () => setItems(cart.list(uid));
    sync();
    window.addEventListener(cart.EVT, sync);
    return () => window.removeEventListener(cart.EVT, sync);
  }, [uid]);

  useEffect(() => {
    if (user) fetchWallet().then((w) => setBalance(w.balance_cents)).catch(() => setBalance(0));
  }, [user, fetchWallet]);

  const total = items.reduce((n, i) => n + i.qty * i.price, 0);
  const totalCents = Math.round(total * 100);
  const [orderId, setOrderId] = useState<string | null>(null);

  const completeOrder = async (useBalance: boolean) => {
    const id = `RSG-${Date.now().toString(36).toUpperCase()}`;
    const orderMeta = { orderId: id, items: items.map((i) => ({ id: i.productId, qty: i.qty, name: i.name, image: i.image, price: i.price })) };
    if (useBalance) {
      const r = await pay({ data: { amountCents: totalCents, description: `Order ${id}`, metadata: orderMeta } });
      setBalance(r.balance_cents);
    } else {
      await recordOrder({ data: { amountCents: totalCents, description: `Order ${id}`, metadata: orderMeta } });
    }
    try {
      const key = `rpg_orders_${uid}`;
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push({ id, items, total, placedAt: new Date().toISOString(), paidWith: useBalance ? "balance" : "stripe" });
      localStorage.setItem(key, JSON.stringify(prev));
    } catch {}
    cart.clear(uid);
    setOrderId(id);
  };

  const buyNow = async () => {
    if (!user) {
      navigate({ to: "/login", search: { redirect: "/cart" } });
      return;
    }
    if (items.length === 0) return;
    setErr(null);

    if (payMethod === "wallet") {
      if (balance === null || balance < totalCents) {
        setErr("Insufficient wallet balance. Top up your wallet to continue.");
        return;
      }
      setBusy(true);
      try {
        await completeOrder(true);
      } catch (e: any) {
        setErr(e?.message ?? "Could not place order");
      } finally {
        setBusy(false);
      }
      return;
    }

    // Stripe path — simulated. Succeeds when shop checkout is enabled, fails when admin turned it off.
    const shopEnabled = settingsStore.get().shopEnabled;
    setStripeStatus("loading");
    await new Promise((r) => setTimeout(r, 2500));
    if (!shopEnabled) {
      setStripeStatus("failed");
      await new Promise((r) => setTimeout(r, 3500));
      setStripeStatus("idle");
      setErr("Stripe payment service is currently unavailable. Please try again later or pay with your wallet balance.");
      return;
    }
    setStripeStatus("idle");
    setBusy(true);
    try {
      await completeOrder(false);
    } catch (e: any) {
      setErr(e?.message ?? "Could not place order");
    } finally {
      setBusy(false);
    }
  };

  if (orderId) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <ShopHeader />
        <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-16 text-center">
          <div className="bg-surface border border-border rounded-2xl p-10">
            <h1 className="text-3xl font-bold mb-2">Order placed 🎉</h1>
            <p className="text-muted-foreground mb-6">Thank you for your purchase. Check your email to continue with your payment. Your order number is:</p>
            <p className="text-2xl font-mono font-bold text-accent mb-8">{orderId}</p>
            <Link to="/shop" className="inline-block px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90">
              Continue shopping
            </Link>
          </div>
        </main>
        <ShopFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-8">Your cart</h1>

        {items.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <p className="text-lg font-semibold mb-2">Your cart is empty</p>
            <Link to="/shop" className="text-accent font-semibold hover:underline">Browse the shop →</Link>
          </div>
        ) : (
          <>
            {!user && (
              <div className="mb-6 border border-border bg-surface rounded-xl px-4 py-3 text-sm">
                You're shopping as a guest.{" "}
                <Link to="/login" search={{ redirect: "/cart" }} className="text-accent font-semibold hover:underline">
                  Sign in
                </Link>{" "}
                to save your cart to your account.
              </div>
            )}
            <ul className="space-y-3">
              {items.map((i) => (
                <li key={i.productId} className="flex items-center gap-4 bg-surface border border-border rounded-2xl p-4">
                  {i.image ? (
                    <img src={i.image} alt={i.name} className="size-20 rounded-lg object-cover" />
                  ) : (
                    <div className="size-20 rounded-lg bg-muted" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{i.name}</p>
                    <p className="text-accent font-semibold">${i.price.toFixed(2)}</p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={i.qty}
                    onChange={(e) => cart.setQty(uid, i.productId, Math.max(1, parseInt(e.target.value || "1", 10)))}
                    className="w-16 px-2 py-2 rounded-lg bg-background border border-border text-center"
                  />
                  <button
                    onClick={() => cart.remove(uid, i.productId)}
                    className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
                    aria-label="Remove"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-8 bg-surface border border-border rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Subtotal</p>
                  <p className="text-3xl font-bold">${total.toFixed(2)}</p>
                </div>
                {user && balance !== null && (
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground inline-flex items-center gap-1"><WalletIcon className="size-3.5" /> Wallet balance</p>
                    <p className="text-lg font-bold">${(balance / 100).toFixed(2)}</p>
                  </div>
                )}
              </div>

              {user && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Payment method</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition ${payMethod === "stripe" ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                      <input type="radio" name="pay" className="mt-1" checked={payMethod === "stripe"} onChange={() => setPayMethod("stripe")} />
                      <div>
                        <p className="font-semibold inline-flex items-center gap-2"><CreditCard className="size-4" /> Credit / Debit card</p>
                        <p className="text-xs text-muted-foreground">Secure checkout via Stripe.</p>
                      </div>
                    </label>
                    <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition ${payMethod === "wallet" ? "border-primary bg-primary/5" : "border-border hover:bg-muted"} ${balance !== null && balance < totalCents ? "opacity-60" : ""}`}>
                      <input type="radio" name="pay" className="mt-1" checked={payMethod === "wallet"} onChange={() => setPayMethod("wallet")} />
                      <div>
                        <p className="font-semibold inline-flex items-center gap-2"><WalletIcon className="size-4" /> Wallet balance</p>
                        <p className="text-xs text-muted-foreground">
                          {balance !== null ? `Available: $${(balance / 100).toFixed(2)}` : "Loading…"}
                          {balance !== null && balance < totalCents && (
                            <> · <Link to="/wallet" className="underline">Top up</Link></>
                          )}
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {err && <p className="text-sm text-destructive">{err}</p>}
              <div className="flex gap-3 flex-wrap justify-end">
                <button
                  onClick={() => cart.clear(uid)}
                  className="px-4 py-3 rounded-xl border border-border font-semibold hover:bg-muted"
                >
                  Clear cart
                </button>
                <button
                  onClick={() => setShowRequest(true)}
                  className="px-6 py-3 rounded-xl border border-primary text-primary font-bold hover:bg-primary/10"
                >
                  Request to buy
                </button>
                <button
                  disabled={busy || stripeStatus !== "idle"}
                  onClick={buyNow}
                  className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2"
                >
                  {busy ? "Processing…" : user ? "Buy now" : "Sign in to checkout"}
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Card payments are processed securely by Stripe. Your order is sent to our team for fulfillment as soon as payment is confirmed.
            </p>
          </>
        )}
      </main>

      {stripeStatus !== "idle" && (
        <div className="fixed inset-0 z-50 bg-background/90 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-surface border border-border rounded-2xl p-10 max-w-md w-full text-center">
            {stripeStatus === "loading" ? (
              <>
                <Loader2 className="size-10 mx-auto mb-4 animate-spin text-primary" />
                <h2 className="text-xl font-bold mb-2">Connecting to Stripe…</h2>
                <p className="text-sm text-muted-foreground">Securely redirecting you to the payment page. Please don't close this window.</p>
              </>
            ) : (
              <>
                <div className="size-12 mx-auto mb-4 rounded-full bg-destructive/10 text-destructive flex items-center justify-center text-2xl font-bold">!</div>
                <h2 className="text-xl font-bold mb-2">Payment failed</h2>
                <p className="text-sm text-muted-foreground">We couldn't reach the Stripe payment service. You haven't been charged. Returning you to your cart…</p>
              </>
            )}
          </div>
        </div>
      )}
      {showRequest && (
        <RequestModal
          onClose={() => setShowRequest(false)}
          items={items.map((i) => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, image: i.image }))}
          source="cart"
          userEmail={user?.email ?? ""}
          userName={(user as any)?.user_metadata?.full_name ?? ""}
          userId={user?.id ?? null}
          clearCartOnSuccess={() => cart.clear(uid)}
        />
      )}
      <ShopFooter />
    </div>
  );
}
