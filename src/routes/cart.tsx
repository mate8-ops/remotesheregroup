import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { cart, type CartItem } from "@/lib/cart";
import { Trash2, Wallet as WalletIcon } from "lucide-react";
import { getMyWallet, payWithBalance } from "@/lib/wallet.functions";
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
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showRequest, setShowRequest] = useState(false);
  const [payWithWallet, setPayWithWallet] = useState(true);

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

  const completeOrder = async () => {
    const id = `RSG-${Date.now().toString(36).toUpperCase()}`;
    const orderMeta = { orderId: id, items: items.map((i) => ({ id: i.productId, qty: i.qty, name: i.name, image: i.image, price: i.price })) };
    const r = await pay({ data: { amountCents: totalCents, description: `Order ${id}`, metadata: orderMeta } });
    setBalance(r.balance_cents);
    try {
      const key = `rpg_orders_${uid}`;
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push({ id, items, total, placedAt: new Date().toISOString(), paidWith: "balance" });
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

    if (balance === null || balance < totalCents) {
      setErr("Insufficient wallet balance. Please contact support to add funds or use 'Request to buy'.");
      return;
    }
    setBusy(true);
    try {
      await completeOrder();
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
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Payment method</p>
                  <label className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition ${payWithWallet && balance !== null && balance >= totalCents ? "border-primary bg-primary/5" : "border-border bg-background"} ${balance !== null && balance < totalCents ? "opacity-60 cursor-not-allowed" : ""}`}>
                    <input
                      type="radio"
                      name="paymethod"
                      className="mt-1"
                      checked={payWithWallet}
                      disabled={balance === null || balance < totalCents}
                      onChange={() => setPayWithWallet(true)}
                    />
                    <div className="flex-1">
                      <p className="font-semibold inline-flex items-center gap-2"><WalletIcon className="size-4" /> Pay with wallet balance</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {balance === null
                          ? "Loading…"
                          : balance >= totalCents
                          ? `Available: $${(balance / 100).toFixed(2)} — will be charged at checkout.`
                          : <>Insufficient funds (${(balance / 100).toFixed(2)} available). <Link to="/wallet" className="underline">Top up</Link> to use this option.</>}
                      </p>
                    </div>
                  </label>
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
                  disabled={busy || (!!user && (balance === null || balance < totalCents))}
                  onClick={buyNow}
                  className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2"
                >
                  {busy ? "Processing…" : user ? (balance !== null && balance < totalCents ? "Wallet not funded" : "Pay with wallet") : "Sign in to checkout"}
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Orders are paid from your wallet balance. Top up your wallet with a card to add funds.
            </p>
          </>
        )}
      </main>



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
