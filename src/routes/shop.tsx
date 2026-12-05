import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { productsStore, settingsStore, PRODUCT_CATEGORIES, useProductImage, type Product, type ProductCategory } from "@/lib/store";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import storefrontImage from "@/assets/storefront-custom-creations.jpg";

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => ({
    cat: typeof search.cat === "string" ? search.cat : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop — Remote Sphere Group" },
      { name: "description", content: "Browse current products, collectibles, apparel, and accessories available from Remote Sphere Group." },
      { property: "og:title", content: "Shop — Remote Sphere Group" },
      { property: "og:description", content: "Browse current products, collectibles, apparel, and accessories available from Remote Sphere Group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
    navigate({ search: { cat: next === "All" ? undefined : next }, replace: true });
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



  const [ratings, setRatings] = useState<Map<string, { avg: number; count: number }>>(new Map());
  useEffect(() => {
    void supabase.from("product_reviews").select("product_id,rating").eq("status", "published").then(({ data }) => {
      const sums = new Map<string, { total: number; count: number }>();
      (data ?? []).forEach((r) => {
        const cur = sums.get(r.product_id) ?? { total: 0, count: 0 };
        sums.set(r.product_id, { total: cur.total + r.rating, count: cur.count + 1 });
      });
      setRatings(new Map([...sums].map(([id, v]) => [id, { avg: v.total / v.count, count: v.count }])));
    });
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
        <section className="relative mb-10 h-[min(64svh,640px)] min-h-[380px] overflow-hidden border border-border">
          <img
            src={storefrontImage}
            alt="A handcrafted reborn doll and custom face mask shown as store creations"
            width={1536}
            height={1024}
            className="absolute inset-0 size-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-background/10" />
          <div className="absolute inset-x-0 bottom-0 border-t border-border/60 bg-background/90 px-6 py-5 backdrop-blur-sm sm:px-8 sm:py-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">Remote Sphere Group · Store</p>
                <h1 className="text-3xl font-bold leading-tight sm:text-4xl">Find something with character.</h1>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Shop current finds, or request a lifelike custom creation.
                </p>
              </div>
              <Link to="/custom-orders" className="text-sm font-bold text-accent hover:underline">Custom orders <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        </section>

        <header className="mb-10">
          <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-3">Browse</p>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Shop by category</h2>
          <p className="text-muted-foreground max-w-2xl">
            Browse products added by our team and sellers, including collectibles, apparel, and accessories.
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
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-7">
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
              {visible.slice(0, visibleCount).map((p) => (
                <Link
                  key={p.id}
                  to="/shop/$productId"
                  params={{ productId: p.id }}
                  search={{ cat: undefined }}
                  className="group h-full min-w-0 flex flex-col bg-surface border border-border rounded-sm sm:rounded-lg overflow-hidden hover:border-accent/60 transition-colors"
                >
                  <div className="relative">
                    <ProductThumb id={p.id} alt={p.name} />
                    {p.discountPrice != null && p.discountPrice < p.price && (
                      <span className="absolute left-2 top-2 bg-destructive px-2 py-1 text-[10px] font-bold uppercase text-destructive-foreground">Sale</span>
                    )}
                  </div>

                  <div className="p-1.5 sm:p-5 flex-1 flex flex-col">
                    <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1 truncate">{p.category || "Store find"}</p>
                    <h3 className="font-bold text-xs sm:text-base leading-tight line-clamp-2 min-h-[2.5em] mb-1">{p.name}</h3>
                    {p.price <= 0 ? (
                      <p className="text-xs sm:text-base font-bold text-accent mb-0 sm:mb-2">Price on request</p>
                    ) : p.discountPrice != null && p.discountPrice < p.price ? (
                      <p className="text-xs sm:text-base mb-0 sm:mb-2 truncate">
                        <span className="text-accent font-bold">${p.discountPrice.toFixed(2)}</span>
                        <span className="ml-2 text-muted-foreground line-through font-semibold">${p.price.toFixed(2)}</span>
                      </p>
                    ) : (
                      <p className="text-accent font-bold text-xs sm:text-base mb-0 sm:mb-2">${p.price.toFixed(2)}</p>
                    )}
                    <CardRating rating={ratings.get(p.id)} />
                    <p className="block text-[10px] sm:text-xs text-muted-foreground truncate min-h-[1.25em]" title={p.description || "View details for this store item."}>{p.description || "View details for this store item."}</p>
                    <p className="mt-auto pt-3 text-xs sm:text-sm font-semibold text-accent">View details →</p>
                  </div>
                </Link>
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
      className="w-full aspect-square object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    />
  );
}

function CardRating({ rating }: { rating?: { avg: number; count: number } }) {
  if (!rating) return <p className="text-[10px] sm:text-xs text-muted-foreground mb-1">No reviews yet</p>;
  const rounded = Math.round(rating.avg);
  return (
    <p className="text-[10px] sm:text-xs mb-1 truncate" aria-label={`Rated ${rating.avg.toFixed(1)} out of 5 from ${rating.count} reviews`}>
      <span className="text-accent" aria-hidden="true">{"★".repeat(rounded)}{"☆".repeat(5 - rounded)}</span>
      <span className="ml-1 text-muted-foreground">({rating.count})</span>
    </p>
  );
}
