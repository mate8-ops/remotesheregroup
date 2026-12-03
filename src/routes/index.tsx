import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Image as ImageIcon, RefreshCw } from "lucide-react";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { Button } from "@/components/ui/button";
import { productsStore, useProductImage, type Product } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import storefrontImage from "@/assets/storefront-custom-creations.jpg";
import dollImage from "@/assets/custom-reborn-doll.jpg";
import maskImage from "@/assets/custom-face-mask.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Remote Sphere Group — Custom Creations & Store Finds" },
      { name: "description", content: "Shop current finds, request a lifelike reborn doll or custom face mask, and explore opportunities with Remote Sphere Group." },
      { property: "og:title", content: "Remote Sphere Group — Custom Creations & Store Finds" },
      { property: "og:description", content: "Explore shop finds, custom reborn dolls, and lifelike face masks from Remote Sphere Group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [remoteWorkEnabled, setRemoteWorkEnabled] = useState(false);

  useEffect(() => {
    const sync = () => {
      setProducts(productsStore.list().filter((product) => product.stock == null || product.stock > 0).slice(0, 12));
      setLoading(productsStore.isLoading());
      setLoadError(productsStore.lastError());
    };
    sync();
    void productsStore.refresh().then(sync);
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase
      .from("site_settings")
      .select("remote_work_enabled")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active && !error) setRemoteWorkEnabled(data?.remote_work_enabled ?? false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ShopHeader />
      <main>
        <section className="relative isolate h-[min(68svh,680px)] min-h-[470px] overflow-hidden border-b border-border">
          <img
            src={storefrontImage}
            alt="A handcrafted reborn doll and a custom sculpted face mask displayed in a studio"
            width={1536}
            height={1024}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-background/10" />
          <div className="absolute inset-x-0 bottom-0 border-t border-border/60 bg-background/90 backdrop-blur-sm">
            <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-6 sm:flex-row sm:items-end sm:justify-between sm:py-7">
              <div className="max-w-2xl">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-accent">Remote Sphere Group · Storefront</p>
                <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Objects with a story.</h1>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Lifelike reborn dolls, custom face masks, and new finds selected by our team.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Button asChild size="lg" className="font-bold">
                  <Link to="/shop" search={{ cat: undefined }}>Shop the store <ArrowRight aria-hidden="true" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="bg-background/80 font-bold">
                  <Link to="/custom-orders">Request a custom piece</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">Made to order</p>
              <h2 className="text-3xl font-bold sm:text-4xl">Start with a custom creation</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Share the details you have in mind. We’ll review your request and confirm a quote before payment.
              </p>
            </div>
            <Button asChild variant="link" className="px-0 font-bold text-accent">
              <Link to="/custom-orders">Explore custom orders <ArrowRight aria-hidden="true" /></Link>
            </Button>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <CustomCategory
              image={dollImage}
              alt="A realistic handcrafted reborn doll collectible"
              eyebrow="Reborn dolls"
              title="A keepsake made just for you"
              description="Request a lifelike doll and tell us about the details, look, and finish you have in mind."
            />
            <CustomCategory
              image={maskImage}
              alt="A realistic custom silicone face mask displayed on a stand"
              eyebrow="Custom face masks"
              title="A custom look, sculpted to order"
              description="Share your mask concept and the features that matter most to your design."
            />
          </div>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">From the shop</p>
                <h2 className="text-3xl font-bold sm:text-4xl">Available in the store</h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">Current products listed by our team and sellers.</p>
              </div>
              <Button asChild variant="outline" className="font-bold">
                <Link to="/shop" search={{ cat: undefined }}>Browse all products <ArrowRight aria-hidden="true" /></Link>
              </Button>
            </div>

            {loadError && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <span>Store products could not be loaded: {loadError}</span>
                <Button variant="outline" size="sm" onClick={() => void productsStore.refresh()}>
                  <RefreshCw aria-hidden="true" /> Try again
                </Button>
              </div>
            )}

            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4">
                {products.map((product) => <FeaturedProduct key={product.id} product={product} />)}
              </div>
            ) : loading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4" aria-label="Loading products">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="overflow-hidden border border-border bg-background">
                    <div className="aspect-square animate-pulse bg-muted" />
                    <div className="space-y-2 p-4">
                      <div className="h-4 w-3/4 animate-pulse bg-muted" />
                      <div className="h-4 w-1/3 animate-pulse bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-dashed border-border px-6 py-14 text-center">
                <ImageIcon className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-semibold">No available products right now.</p>
                <p className="mt-1 text-sm text-muted-foreground">Check the full store again soon.</p>
                <Button asChild variant="link" className="mt-2 text-accent">
                  <Link to="/shop" search={{ cat: undefined }}>Open the store</Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        {remoteWorkEnabled && <section className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-16 sm:flex-row sm:items-center sm:justify-between sm:py-20">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">Work with us</p>
            <h2 className="text-3xl font-bold sm:text-4xl">Looking for a remote opportunity?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Explore the work options and application information available through Remote Sphere Group.
            </p>
          </div>
          <Button asChild size="lg" variant="outline" className="shrink-0 font-bold">
            <Link to="/careers">Visit careers <BriefcaseBusiness aria-hidden="true" /></Link>
          </Button>
        </section>}
      </main>
      <ShopFooter />
    </div>
  );
}

function CustomCategory({ image, alt, eyebrow, title, description }: {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <article className="group overflow-hidden border border-border bg-background">
      <div className="aspect-[4/3] overflow-hidden bg-muted">
        <img src={image} alt={alt} width={960} height={1200} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
      </div>
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>
        <h3 className="text-xl font-bold sm:text-2xl">{title}</h3>
        <p className="min-h-[3rem] text-sm leading-relaxed text-muted-foreground">{description}</p>
        <Button asChild variant="link" className="w-fit justify-start px-0 font-bold text-accent">
          <Link to="/custom-orders">Request this custom piece <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </div>
    </article>
  );
}

function FeaturedProduct({ product }: { product: Product }) {
  const image = useProductImage(product.id);
  const price = product.discountPrice != null && product.discountPrice < product.price ? product.discountPrice : product.price;

  return (
    <Link
      to="/shop/$productId"
      params={{ productId: product.id }}
      search={{ cat: undefined }}
      className="group flex h-full min-w-0 flex-col overflow-hidden border border-border bg-background transition-colors hover:border-accent/60"
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {product.discountPrice != null && product.discountPrice < product.price && (
          <span className="absolute left-2 top-2 z-10 bg-destructive px-2 py-1 text-[10px] font-bold uppercase text-destructive-foreground">Sale</span>
        )}
        {image ? (
          <img src={image} alt={product.name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : image === undefined ? (
          <div className="size-full animate-pulse bg-muted" />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">No image</div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground sm:text-xs">{product.category || "Store find"}</p>
        <h3 className="line-clamp-2 min-h-[2.75rem] text-sm font-bold leading-snug sm:text-base">{product.name}</h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <p className="text-sm font-bold text-accent sm:text-base">{product.price <= 0 ? "Price on request" : `$${price.toFixed(2)}`}</p>
          {product.price > 0 && product.discountPrice != null && product.discountPrice < product.price && (
            <p className="text-xs text-muted-foreground line-through">${product.price.toFixed(2)}</p>
          )}
        </div>
        <p className="mt-auto pt-3 text-xs font-semibold text-foreground">View details <ArrowRight className="ml-1 inline size-3.5" aria-hidden="true" /></p>
      </div>
    </Link>
  );
}
