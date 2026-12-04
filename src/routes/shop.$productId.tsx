import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { productsStore, settingsStore, useProductImage, type Product } from "@/lib/store";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { useAuth } from "@/lib/auth";
import { cart } from "@/lib/cart";
import { submitPurchaseRequest } from "@/lib/purchase-requests.functions";
import { listMyAddresses } from "@/lib/addresses.functions";
import { Minus, Plus } from "lucide-react";
import { ProductReviews } from "@/components/ProductReviews";

export const Route = createFileRoute("/shop/$productId")({
  head: () => ({
    meta: [
      { title: "Product — Remote Sphere Group" },
      { name: "description", content: "View product details and request or order this item from Remote Sphere Group." },
      { property: "og:title", content: "Product — Remote Sphere Group" },
      { property: "og:description", content: "View product details and request or order this item from Remote Sphere Group." },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProductPage,
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-3">Product not found</h1>
        <Link to="/shop" search={{ cat: undefined }} className="text-accent underline">← Back to shop</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
        <div className="text-center">
          <p className="mb-4 text-muted-foreground">{error instanceof Error ? error.message : "Something went wrong."}</p>
          <button onClick={() => { router.invalidate(); reset(); }} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg">Try again</button>
        </div>
      </div>
    );
  },
});

type MediaItem = { kind: "image" | "video"; src: string };

function ProductPage() {
  const { productId } = Route.useParams();
  const [product, setProduct] = useState<Product | undefined>();
  const [shopEnabled, setShopEnabled] = useState(true);
  const [added, setAdded] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [showRequest, setShowRequest] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [recommended, setRecommended] = useState<Product[]>([]);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      // Show the lightweight cached version immediately for snappy navigation.
      const cached = productsStore.get(productId);
      if (cached) setProduct(cached);
      setShopEnabled(settingsStore.get().shopEnabled);
      setActiveIdx(0);
      setDescExpanded(false);
      // Then fetch the full product (with gallery images + videos) on demand.
      productsStore.getFull(productId).then((full) => {
        if (!cancelled && full) setProduct(full);
      });
      // Compute random recommendations from other in-stock products.
      const all = productsStore.list().filter((p) => {
        if (p.id === productId) return false;
        return p.stock === null || p.stock === undefined || p.stock > 0;
      });
      const shuffled = [...all].sort(() => Math.random() - 0.5).slice(0, 4);
      setRecommended(shuffled);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => { cancelled = true; window.removeEventListener("rpg:store-update", sync); };
  }, [productId]);

  const DESC_LIMIT = 200;
  const fullDesc = product?.description || "";
  const isLong = fullDesc.length > DESC_LIMIT;
  const shownDesc = !isLong || descExpanded ? fullDesc : fullDesc.slice(0, DESC_LIMIT).trimEnd() + "…";

  const media: MediaItem[] = useMemo(() => {
    if (!product) return [];
    const imgs: MediaItem[] = [];
    const seen = new Set<string>();
    const pushImg = (src?: string) => {
      if (!src || seen.has(src)) return;
      seen.add(src);
      imgs.push({ kind: "image", src });
    };
    pushImg(product.image);
    (product.images ?? []).forEach(pushImg);
    const vids: MediaItem[] = (product.videos ?? []).map((src) => ({ kind: "video" as const, src }));
    return [...imgs, ...vids];
  }, [product]);

  if (!product) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <ShopHeader />
        <main className="flex-1 max-w-3xl mx-auto px-6 py-24 text-center">
          <h1 className="text-3xl font-bold mb-3">Product not found</h1>
          <p className="text-muted-foreground mb-6">This item may have been removed.</p>
          <Link to="/shop" search={{ cat: undefined }} className="text-accent underline">← Back to shop</Link>
        </main>
        <ShopFooter />
      </div>
    );
  }

  const active = media[activeIdx];
  const quoteOnly = product.price <= 0;
  const maxQty = typeof product.stock === "number" && product.stock > 0 ? product.stock : 99;
  const inStock = product.stock === null || product.stock === undefined || product.stock > 0;
  const stockLabel =
    product.stock === null || product.stock === undefined
      ? "Availability: in stock"
      : product.stock > 0
        ? `${product.stock} available`
        : "Out of stock";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12">
        <Link to="/shop" search={{ cat: undefined }} className="text-sm text-muted-foreground hover:text-accent">← Back to shop</Link>
        <div className="grid md:grid-cols-2 gap-12 mt-6">
          <div className="space-y-3">
            <div className="bg-surface border border-border rounded-2xl overflow-hidden aspect-square">
              {active?.kind === "video" ? (
                <video src={active.src} controls className="w-full h-full object-cover bg-black" />
              ) : active?.kind === "image" ? (
                <img src={active.src} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground">No image</div>
              )}
            </div>
            {media.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-mandatory">
                {media.map((m, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`relative shrink-0 size-20 sm:size-24 snap-start rounded-lg overflow-hidden border-2 ${i === activeIdx ? "border-accent" : "border-border hover:border-accent/40"}`}
                    aria-label={m.kind === "video" ? `Play video ${i + 1}` : `View image ${i + 1}`}
                  >
                    {m.kind === "video" ? (
                      <>
                        <video src={m.src} className="w-full h-full object-cover bg-black" muted preload="metadata" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white text-lg">▶</span>
                      </>
                    ) : (
                      <img src={m.src} alt="" className="w-full h-full object-cover" loading="lazy" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-accent font-bold mb-2">{product.category}</p>
            <h1 className="text-4xl font-bold mb-3 break-words">{product.name}</h1>
            {quoteOnly ? (
              <p className="text-2xl font-bold text-accent mb-2">Price on request</p>
            ) : product.discountPrice != null && product.discountPrice < product.price ? (
              <p className="mb-2">
                <span className="text-2xl font-bold text-accent">${product.discountPrice.toFixed(2)}</span>
                <span className="ml-3 text-lg text-muted-foreground line-through font-semibold">${product.price.toFixed(2)}</span>
                <span className="ml-2 inline-flex bg-destructive px-2 py-1 text-xs font-bold uppercase tracking-wider text-destructive-foreground">Sale</span>
              </p>
            ) : (
              <p className="text-2xl font-bold text-accent mb-2">${product.price.toFixed(2)}</p>
            )}
            <p className={`text-sm font-semibold mb-6 ${inStock ? "text-emerald-500" : "text-destructive"}`}>
              {stockLabel}
            </p>



            {/* Quantity selector */}
            <div className="mb-4 flex items-center gap-3">
              <span className="text-sm font-semibold">Quantity</span>
              <div className="inline-flex items-center border border-border rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 hover:bg-muted"
                  aria-label="Decrease quantity"
                >
                  <Minus className="size-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={maxQty}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(maxQty, parseInt(e.target.value || "1", 10))))}
                  className="w-14 text-center bg-transparent border-0 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  className="px-3 py-2 hover:bg-muted"
                  aria-label="Increase quantity"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-col sm:flex-row gap-3">
              {!quoteOnly && (
                <button
                  disabled={!inStock}
                  onClick={() => {
                    cart.add(user?.id ?? "guest", product, qty);
                    setAdded(true);
                    setTimeout(() => setAdded(false), 1800);
                  }}
                  className="flex-1 bg-accent text-accent-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {added ? "Added to cart ✓" : "Add to cart"}
                </button>
              )}
              <button
                disabled={!inStock}
                onClick={() => setShowRequest(true)}
                className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-50"
              >
                {quoteOnly ? "Request a quote" : "Order now"}
              </button>
              <Link to="/cart" className="flex-1 inline-flex items-center justify-center border border-border py-3 rounded-xl font-bold hover:bg-muted">
                View cart
              </Link>
            </div>

            {product.url && (
              <div className="space-y-2 mb-6">
                <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
                  <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                </div>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full bg-secondary text-secondary-foreground py-3 rounded-xl font-bold hover:opacity-90"
                >
                  Pay with secure link →
                </a>
                <p className="text-xs text-muted-foreground text-center">Opens our hosted checkout in a new tab.</p>
              </div>
            )}
          </div>
        </div>

        <section className="mt-16 max-w-3xl">
          <h2 className="text-2xl font-bold mb-4">Product description</h2>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
            {fullDesc ? shownDesc : "No description provided."}
          </p>
          {isLong && (
            <button
              type="button"
              onClick={() => setDescExpanded((v) => !v)}
              className="mt-3 text-sm font-bold text-accent hover:underline"
            >
              {descExpanded ? "Show less" : "Read more"}
            </button>
          )}
        </section>

        <ProductReviews productId={product.id} />

        {recommended.length > 0 && (
          <section className="mt-20">
            <div className="flex items-end justify-between mb-6">
              <h2 className="text-2xl font-bold">You may also like</h2>
              <Link to="/shop" search={{ cat: undefined }} className="text-sm text-accent hover:underline">Browse all →</Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {recommended.map((p) => {
                const eff = p.discountPrice != null && p.discountPrice < p.price ? p.discountPrice : p.price;
                return (
                  <Link
                    key={p.id}
                    to="/shop/$productId"
                    params={{ productId: p.id }}
                    search={{ cat: undefined }}
                    className="group bg-surface border border-border rounded-2xl overflow-hidden hover:border-accent transition-colors"
                  >
                    <RecommendedThumb id={p.id} fallback={p.image} alt={p.name} />
                    <div className="p-3">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground truncate">{p.category}</p>
                      <p className="font-semibold truncate">{p.name}</p>
                      <p className="text-accent font-bold mt-1">${eff.toFixed(2)}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>


      {showRequest && (
        <RequestModal
          onClose={() => setShowRequest(false)}
          items={[{ productId: product.id, name: product.name, price: product.price, qty, image: product.image }]}
          source="product"
          userEmail={user?.email ?? ""}
          userName={(user as any)?.user_metadata?.full_name ?? ""}
          userId={user?.id ?? null}
          onSuccess={() => {
            navigate({ to: "/cart" });
          }}
        />
      )}

      <ShopFooter />
    </div>
  );
}

export function RequestModal({
  onClose,
  items,
  source,
  userEmail,
  userName,
  userId,
  onSuccess,
  clearCartOnSuccess,
}: {
  onClose: () => void;
  items: { productId: string; name: string; price: number; qty: number; image?: string | null }[];
  source: "product" | "cart";
  userEmail: string;
  userName: string;
  userId: string | null;
  onSuccess?: () => void;
  clearCartOnSuccess?: () => void;
}) {
  const [fullName, setFullName] = useState(userName);
  const [email, setEmail] = useState(userEmail);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; emailed: boolean } | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<any[] | null>(null);
  const [selectedAddrId, setSelectedAddrId] = useState<string>("");
  const submit = useServerFn(submitPurchaseRequest);
  const fetchAddresses = useServerFn(listMyAddresses);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchAddresses()
      .then((r) => {
        if (cancelled) return;
        const items = r?.items ?? [];
        setSavedAddresses(items);
        const def = items.find((a: any) => a.is_default) ?? items[0];
        if (def) {
          setSelectedAddrId(def.id);
          applyAddress(def);
        }
      })
      .catch(() => { if (!cancelled) setSavedAddresses([]); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const applyAddress = (a: any) => {
    if (a.recipient) setFullName(a.recipient);
    if (a.phone) setPhone(a.phone);
    const lines = [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(", "), a.country]
      .filter(Boolean).join("\n");
    setAddress(lines);
  };

  const subtotal = items.reduce((n, i) => n + i.qty * i.price, 0);
  const quoteOnly = items.every((item) => item.price <= 0);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r = await submit({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          notes: notes.trim() || undefined,
          items: items.map((i) => ({
            productId: i.productId,
            name: i.name,
            price: i.price,
            qty: i.qty,
          })),
          source,
        },
      });
      setDone({ id: r.id, emailed: r.emailed });
      clearCartOnSuccess?.();
    } catch (e: any) {
      setErr(e?.message ?? "Could not send request. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-lg my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="font-bold text-lg">{done ? "Request received" : "Order now"}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close">✕</button>
        </div>

        {done ? (
          <div className="p-6 space-y-3">
            <p className="text-sm">
              Thanks — your request <span className="font-mono text-accent">{done.id.slice(0, 8).toUpperCase()}</span> has been received. You can track it under <Link to="/orders" className="text-accent underline">Your orders</Link>; our team will follow up shortly.
            </p>
            <button onClick={() => { onClose(); onSuccess?.(); }} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="p-6 space-y-3">
            <p className="text-xs text-muted-foreground">
              No payment is taken here. Submit your details and our team will review your request and follow up with next steps.
            </p>

            <div className="bg-background border border-border rounded-xl p-3 max-h-44 overflow-y-auto text-sm space-y-1">
              {items.map((i) => (
                <div key={i.productId} className="flex justify-between gap-2">
                  <span className="truncate">{i.name} × {i.qty}</span>
                  <span className="font-semibold whitespace-nowrap">{i.price <= 0 ? "Quote requested" : `$${(i.price * i.qty).toFixed(2)}`}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 mt-2 border-t border-border font-bold">
                <span>Subtotal</span>
                <span>{quoteOnly ? "To be confirmed" : `$${subtotal.toFixed(2)}`}</span>
              </div>
            </div>

            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} placeholder="Full name" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} placeholder="Email" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} placeholder="Phone number" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
            {userId && savedAddresses && savedAddresses.length > 0 && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Use a saved address</label>
                <select
                  value={selectedAddrId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedAddrId(id);
                    if (id === "") {
                      setAddress("");
                    } else {
                      const a = savedAddresses.find((x: any) => x.id === id);
                      if (a) applyAddress(a);
                    }
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-border"
                >
                  <option value="">Enter a new address…</option>
                  {savedAddresses.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {(a.label ? `${a.label} — ` : "") + [a.line1, a.city, a.country].filter(Boolean).join(", ")}
                      {a.is_default ? " (default)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <AddressAutocomplete value={address} onChange={setAddress} required placeholder="Delivery address" rows={3} />
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="Notes (optional)" rows={2} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border resize-none" />

            {err && <p className="text-sm text-destructive">{err}</p>}

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="flex-1 px-4 py-3 rounded-xl border border-border font-semibold hover:bg-muted">Cancel</button>
              <button type="submit" disabled={busy} className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60">
                {busy ? "Sending…" : "Send request"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function RecommendedThumb({ id, fallback, alt }: { id: string; fallback?: string | null; alt: string }) {
  const loaded = useProductImage(id);
  const src = loaded ?? fallback ?? null;
  return (
    <div className="aspect-square bg-muted overflow-hidden">
      {src ? (
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      ) : loaded === undefined ? (
        <div className="w-full h-full bg-muted animate-pulse" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
          No image
        </div>
      )}
    </div>
  );
}
