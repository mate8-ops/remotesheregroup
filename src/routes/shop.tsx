import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { productsStore, settingsStore, type Product } from "@/lib/store";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Shop — Remotepathgroup" },
      { name: "description", content: "Browse Remotepathgroup branded merchandise and remote-work essentials." },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [shopEnabled, setShopEnabled] = useState(true);

  useEffect(() => {
    const sync = () => {
      setProducts(productsStore.list());
      setShopEnabled(settingsStore.get().shopEnabled);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="font-display text-2xl font-bold italic tracking-tight">
            REMOTEPATH
          </Link>
          <Link to="/" className="text-sm font-medium hover:text-accent">← Back home</Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-16">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-3">Shop</h1>
          <p className="text-muted-foreground max-w-2xl">
            Curated remote-work essentials and branded merchandise. New items added regularly.
          </p>
          {!shopEnabled && (
            <div className="mt-6 border border-border bg-surface rounded-xl px-4 py-3 text-sm">
              <strong>Purchases paused.</strong> You can browse, but new orders aren't accepted right now.
            </div>
          )}
        </header>

        {products.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <p className="text-lg font-semibold mb-2">No products yet</p>
            <p className="text-muted-foreground text-sm">Check back soon — new items are added by our team.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((p) => (
              <Link
                key={p.id}
                to="/shop/$productId"
                params={{ productId: p.id }}
                className="group bg-surface border border-border rounded-2xl overflow-hidden hover:border-accent/40 transition-all"
              >
                {p.image ? (
                  <img src={p.image} alt={p.name} className="w-full aspect-square object-cover group-hover:scale-[1.02] transition-transform" />
                ) : (
                  <div className="w-full aspect-square bg-muted flex items-center justify-center text-muted-foreground text-sm">
                    No image
                  </div>
                )}
                <div className="p-5">
                  <h3 className="font-bold text-lg mb-1">{p.name}</h3>
                  <p className="text-accent font-bold mb-2">${p.price.toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground line-clamp-3">{p.description}</p>
                  <p className="mt-4 text-sm font-semibold text-accent">View details →</p>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-16 p-6 bg-surface border border-border rounded-xl text-xs text-muted-foreground">
          <strong className="text-foreground">Disclaimer:</strong> Remotepathgroup, Inc. does not guarantee product
          availability, fulfillment outcomes, or any specific results from purchases. See our{" "}
          <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link>.
        </div>
      </main>
    </div>
  );
}
