import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { cart, type CartItem } from "@/lib/cart";
import { Trash2 } from "lucide-react";
import { RequestModal } from "@/routes/shop.$productId";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [
    { title: "Your Cart — Remote Sphere Group" },
    { name: "description", content: "Review the products in your Remote Sphere Group shopping cart." },
    { property: "og:title", content: "Your Cart — Remote Sphere Group" },
    { property: "og:description", content: "Review products selected from the Remote Sphere Group store." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: CartPage,
});

function CartPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const uid = user?.id ?? "guest";
  const [showRequest, setShowRequest] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);

  useEffect(() => {
    const sync = () => setItems(cart.list(uid));
    sync();
    window.addEventListener(cart.EVT, sync);
    return () => window.removeEventListener(cart.EVT, sync);
  }, [uid]);

  const total = items.reduce((n, i) => n + i.qty * i.price, 0);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-8">Your cart</h1>

        {items.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <p className="text-lg font-semibold mb-2">Your cart is empty</p>
            <Link to="/shop" search={{ cat: undefined }} className="text-accent font-semibold hover:underline">Browse the shop →</Link>
          </div>
        ) : (
          <>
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
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Subtotal</p>
                  <p className="text-3xl font-bold">${total.toFixed(2)}</p>
                </div>
              </div>

              <div className="flex gap-3 flex-wrap justify-end">
                <button
                  onClick={() => cart.clear(uid)}
                  className="px-4 py-3 rounded-xl border border-border font-semibold hover:bg-muted"
                >
                  Clear cart
                </button>
                <button
                  onClick={() => setShowRequest(true)}
                  className="px-6 py-3 rounded-xl border-2 border-primary text-primary font-bold hover:bg-primary/5"
                >
                  Request to Buy
                </button>
                <button
                  onClick={() => setShowCheckout(true)}
                  className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90"
                >
                  Pay now
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Pay now with card via secure checkout, or send a Request to Buy and our team will email you a checkout link.
            </p>

            {showCheckout && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-4">
                <div className="bg-background rounded-2xl shadow-2xl w-full max-w-3xl my-8">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                    <h2 className="text-xl font-bold">Secure checkout</h2>
                    <button
                      onClick={() => setShowCheckout(false)}
                      className="px-3 py-1 rounded-lg hover:bg-muted text-muted-foreground"
                    >
                      Close
                    </button>
                  </div>
                  <PaymentTestModeBanner />
                  <div className="p-2">
                    <StripeEmbeddedCheckout
                      items={items.map((i) => ({
                        productId: i.productId,
                        name: i.name,
                        amountCents: Math.round(i.price * 100),
                        quantity: i.qty,
                        image: i.image,
                      }))}
                      customerEmail={user?.email ?? ""}
                      customerName={(user as any)?.user_metadata?.full_name ?? ""}
                      userId={user?.id ?? ""}
                      returnUrl={`${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`}
                    />
                  </div>
                </div>
              </div>
            )}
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
