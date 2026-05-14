import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { productsStore, inquiriesStore, settingsStore, type Product } from "@/lib/store";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { cart } from "@/lib/cart";

export const Route = createFileRoute("/shop/$productId")({
  head: ({ params }) => ({
    meta: [{ title: `Product — RemoteSpheregroup` }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-3">Product not found</h1>
        <Link to="/shop" className="text-accent underline">← Back to shop</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
        <div className="text-center">
          <p className="mb-4 text-muted-foreground">{error.message}</p>
          <button onClick={() => { router.invalidate(); reset(); }} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg">Try again</button>
        </div>
      </div>
    );
  },
});

function ProductPage() {
  const { productId } = Route.useParams();
  const [product, setProduct] = useState<Product | undefined>();
  const [shopEnabled, setShopEnabled] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [added, setAdded] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const sync = () => {
      setProduct(productsStore.get(productId));
      setShopEnabled(settingsStore.get().shopEnabled);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, [productId]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    inquiriesStore.add({
      productId: product.id,
      productName: product.name,
      name: form.name.trim().slice(0, 100),
      email: form.email.trim().slice(0, 255),
      message: form.message.trim().slice(0, 1000),
    });
    setSubmitted(true);
  };

  if (!product) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <ShopHeader />
        <main className="flex-1 max-w-3xl mx-auto px-6 py-24 text-center">
          <h1 className="text-3xl font-bold mb-3">Product not found</h1>
          <p className="text-muted-foreground mb-6">This item may have been removed.</p>
          <Link to="/shop" className="text-accent underline">← Back to shop</Link>
        </main>
        <ShopFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12">
        <Link to="/shop" className="text-sm text-muted-foreground hover:text-accent">← Back to shop</Link>
        <div className="grid md:grid-cols-2 gap-12 mt-6">
          <div className="bg-surface border border-border rounded-2xl overflow-hidden">
            {product.image ? (
              <img src={product.image} alt={product.name} className="w-full aspect-square object-cover" />
            ) : (
              <div className="w-full aspect-square bg-muted flex items-center justify-center text-muted-foreground">No image</div>
            )}
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-accent font-bold mb-2">{product.category}</p>
            <h1 className="text-4xl font-bold mb-3">{product.name}</h1>
            <p className="text-2xl font-bold text-accent mb-6">${product.price.toFixed(2)}</p>
            <p className="text-muted-foreground mb-6 leading-relaxed whitespace-pre-wrap">{product.description || "No description provided."}</p>

            {shopEnabled && (
              <div className="mb-6 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    cart.add(user?.id ?? "guest", product, 1);
                    setAdded(true);
                    setTimeout(() => setAdded(false), 1800);
                  }}
                  className="flex-1 bg-accent text-accent-foreground py-3 rounded-xl font-bold hover:opacity-90"
                >
                  {added ? "Added to cart ✓" : "Add to cart"}
                </button>
                <button
                  onClick={() => {
                    cart.add(user?.id ?? "guest", product, 1);
                    navigate({ to: "/cart" });
                  }}
                  className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90"
                >
                  Buy now
                </button>
                <Link to="/cart" className="flex-1 inline-flex items-center justify-center border border-border py-3 rounded-xl font-bold hover:bg-muted">
                  View cart
                </Link>
              </div>
            )}

            {product.url ? (
              <a
                href={product.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90"
              >
                Buy now →
              </a>
            ) : !shopEnabled ? (
              <div className="border border-border rounded-xl p-6 bg-surface">
                <p className="font-semibold mb-1">Purchases are paused</p>
                <p className="text-sm text-muted-foreground">This product is currently not available for purchase requests. Please check back later.</p>
              </div>
            ) : submitted ? (
              <div className="border border-accent/30 bg-accent/5 rounded-xl p-6">
                <p className="font-semibold mb-1">Request received</p>
                <p className="text-sm text-muted-foreground">Thanks — our team will follow up by email with availability and payment details.</p>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-6 space-y-4">
                <h2 className="font-bold text-lg">Request to buy</h2>
                <p className="text-xs text-muted-foreground">No payment is taken here. We'll email you a secure checkout link.</p>
                <input required maxLength={100} placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-background border border-border" />
                <input required type="email" maxLength={255} placeholder="Your email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-background border border-border" />
                <textarea maxLength={1000} rows={3} placeholder="Notes (optional)" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-background border border-border resize-none" />
                <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
                  Send purchase request
                </button>
              </form>
            )}

            <p className="text-xs text-muted-foreground mt-6">
              RemoteSpheregroup, Inc. does not guarantee product availability or fulfillment outcomes. See{" "}
              <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link>.
            </p>
          </div>
        </div>
      </main>
      <ShopFooter />
    </div>
  );
}
