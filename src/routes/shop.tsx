import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { productsStore, settingsStore, PRODUCT_CATEGORIES, useProductImage, type Product, type ProductCategory } from "@/lib/store";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { RevealOnScroll } from "@/components/RevealOnScroll";

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => ({
    cat: typeof search.cat === "string" ? search.cat : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop — Remote Sphere Group" },
      { name: "description", content: "Browse Remote Sphere Group branded merchandise and remote-work essentials by category." },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const location = useLocation();
  const { cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  // SSR-safe initial state: server has no cache, so start empty + loading and
  // hydrate from the store inside useEffect. Avoids React hydration mismatch.
  const [products, setProducts] = useState<Product[]>([]);
  const [shopEnabled, setShopEnabled] = useState(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const initial: ProductCategory | "All" =
    cat && (PRODUCT_CATEGORIES as readonly string[]).includes(cat) ? (cat as ProductCategory) : "All";
  const [active, setActive] = useState<ProductCategory | "All">(initial);
  const PAGE_SIZE = 15;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setActive(cat && (PRODUCT_CATEGORIES as readonly string[]).includes(cat) ? (cat as ProductCategory) : "All");
    setVisibleCount(PAGE_SIZE);
  }, [cat]);

  const setCategory = (next: ProductCategory | "All") => {
    setActive(next);
    setVisibleCount(PAGE_SIZE);
    navigate({ search: next === "All" ? {} : { cat: next }, replace: true });
  };

  useEffect(() => {
    const sync = () => {
      setProducts(productsStore.list());
      setShopEnabled(settingsStore.get().shopEnabled);
      setLoading(productsStore.isLoading());
      setLoadError(productsStore.lastError());
    };
    sync();
    productsStore.refresh();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);



  const visible = useMemo(
    () => (active === "All" ? products : products.filter((p) => p.category === active)),
    [products, active],
  );

  const counts = useMemo(() => {
    const map = new Map<ProductCategory, number>();
    products.forEach((p) => {
      if (!p.category) return;
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
    });
    return map;
  }, [products]);

  if (location.pathname !== "/shop") return <Outlet />;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-16">
        <section className="relative overflow-hidden rounded-3xl mb-10 bg-gradient-to-br from-primary via-primary to-accent text-primary-foreground px-8 py-12 sm:px-12 sm:py-16">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_top_right,white,transparent_60%)]" />
          <div className="relative max-w-2xl">
            <p className="text-xs uppercase tracking-[0.4em] font-bold text-accent-foreground/80 mb-3">Sphere Store</p>
            <h1 className="text-4xl md:text-5xl font-bold mb-3 leading-tight">Gear up for remote work.</h1>
            <p className="text-primary-foreground/80 text-sm md:text-base max-w-xl">
              Curated essentials, branded merch, and seller drops — refreshed weekly.
            </p>
          </div>
        </section>

        <header className="mb-10">
          <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-3">Browse</p>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Shop by category</h2>
          <p className="text-muted-foreground max-w-2xl">
            Curated remote-work essentials and branded merchandise. New items added regularly.
          </p>
          {!shopEnabled && (
            <div className="mt-6 border border-border bg-surface rounded-xl px-4 py-3 text-sm">
              <strong>Purchases paused.</strong> You can browse, but new orders aren't accepted right now.
            </div>
          )}
        </header>


        <div className="flex flex-wrap gap-2 mb-10">
          <CategoryChip label={`All (${products.length})`} active={active === "All"} onClick={() => setCategory("All")} />
          {PRODUCT_CATEGORIES.map((c) => (
            <CategoryChip
              key={c}
              label={`${c} (${counts.get(c) ?? 0})`}
              active={active === c}
              onClick={() => setCategory(c)}
            />
          ))}
        </div>

        {loadError && (
          <div className="mb-6 border border-destructive/40 bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3">
            <span>Couldn't load products: {loadError}</span>
            <button
              onClick={() => { setLoadError(null); productsStore.refresh(); }}
              className="px-3 py-1 rounded-md bg-destructive text-destructive-foreground text-xs font-semibold"
            >Retry</button>
          </div>
        )}

        {visible.length === 0 ? (
          loading && products.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-surface border border-border rounded-lg sm:rounded-2xl overflow-hidden animate-pulse">
                  <div className="w-full aspect-square bg-muted" />
                  <div className="p-2 sm:p-5 space-y-2">
                    <div className="h-3 bg-muted rounded w-3/4" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
              <p className="text-lg font-semibold mb-2">
                {products.length === 0 ? "No products yet" : `No items in "${active}"`}
              </p>
              <p className="text-muted-foreground text-sm">Check back soon — new items are added by our team.</p>
            </div>
          )

        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
              {visible.slice(0, visibleCount).map((p, idx) => (
                <RevealOnScroll key={p.id} delay={Math.min(idx, 8) * 60} className="h-full">
                  <Link
                    to="/shop/$productId"
                    params={{ productId: p.id }}
                    className="group h-full flex flex-col bg-surface border border-border rounded-lg sm:rounded-2xl overflow-hidden hover:border-accent/40 hover:shadow-lg hover:-translate-y-0.5 transition-all"
                  >
                    <ProductThumb id={p.id} alt={p.name} />

                    <div className="p-1.5 sm:p-5 flex-1 flex flex-col">
                      <p className="hidden sm:block text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1">{p.category}</p>
                      <h3 className="font-bold text-[11px] sm:text-lg leading-tight line-clamp-2 min-h-[2.2em] sm:min-h-[2.4em] mb-1">{p.name}</h3>
                      {p.discountPrice != null && p.discountPrice < p.price ? (
                        <p className="text-xs sm:text-base mb-0 sm:mb-2 truncate">
                          <span className="text-accent font-bold">${p.discountPrice.toFixed(2)}</span>
                          <span className="ml-2 text-muted-foreground line-through font-semibold">${p.price.toFixed(2)}</span>
                        </p>
                      ) : (
                        <p className="text-accent font-bold text-xs sm:text-base mb-0 sm:mb-2">${p.price.toFixed(2)}</p>
                      )}
                      <p className="hidden sm:block text-sm text-muted-foreground line-clamp-2 min-h-[2.5em]">{p.description}</p>
                      <p className="hidden sm:block mt-auto pt-3 text-sm font-semibold text-accent">View details →</p>
                    </div>
                  </Link>
                </RevealOnScroll>
              ))}
            </div>

            {visibleCount < visible.length && (
              <div className="mt-10 flex flex-col items-center gap-3">
                <p className="text-xs text-muted-foreground">
                  Showing {visibleCount} of {visible.length}
                </p>
                <button
                  onClick={() => {
                    setVisibleCount((c) => Math.min(c + PAGE_SIZE, visible.length));
                    requestAnimationFrame(() => {
                      window.scrollBy({ top: 200, behavior: "smooth" });
                    });
                  }}
                  className="px-8 py-3 rounded-full bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 hover:shadow-lg transition-all"
                >
                  Show next {Math.min(PAGE_SIZE, visible.length - visibleCount)} products →
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <ShopFooter />
    </div>
  );
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-surface text-foreground border-border hover:border-accent/50"
      }`}
    >
      {label}
    </button>
  );
}

function ProductThumb({ id, alt }: { id: string; alt: string }) {
  const src = useProductImage(id);
  if (src === undefined) {
    return <div className="w-full aspect-square bg-muted animate-pulse" />;
  }
  if (!src) {
    return (
      <div className="w-full aspect-square bg-muted flex items-center justify-center text-muted-foreground text-xs">
        No image
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="w-full aspect-square object-cover group-hover:scale-[1.02] transition-transform"
    />
  );
}
