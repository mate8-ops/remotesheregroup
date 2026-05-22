import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { productsStore, inquiriesStore, settingsStore, type Product } from "@/lib/store";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { cart } from "@/lib/cart";

export const Route = createFileRoute("/shop/$productId")({
  head: () => ({
    meta: [{ title: `Product — Remote Sphere Group` }, { name: "robots", content: "noindex" }],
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

type MediaItem = { kind: "image" | "video"; src: string };

function ProductPage() {
  const { productId } = Route.useParams();
  const [product, setProduct] = useState<Product | undefined>();
  const [shopEnabled, setShopEnabled] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [added, setAdded] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const sync = () => {
      setProduct(productsStore.get(productId));
      setShopEnabled(settingsStore.get().shopEnabled);
      setActiveIdx(0);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, [productId]);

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
          <Link to="/shop" className="text-accent underline">← Back to shop</Link>
        </main>
        <ShopFooter />
      </div>
    );
  }

  const active = media[activeIdx];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12">
        <Link to="/shop" className="text-sm text-muted-foreground hover:text-accent">← Back to shop</Link>
        <div className="grid md:grid-cols-2 gap-12 mt-6">
          <div className="space-y-3">
            <div className="bg-surface border border-border rounded-2xl overflow-hidden">
              {active?.kind === "video" ? (
                <video src={active.src} controls className="w-full aspect-square object-cover bg-black" />
              ) : active?.kind === "image" ? (
                <img src={active.src} alt={product.name} className="w-full aspect-square object-cover" />
              ) : (
                <div className="w-full aspect-square bg-muted flex items-center justify-center text-muted-foreground">No image</div>
              )}
            </div>
            {media.length > 1 && (
              <div className="grid grid-cols-5 gap-2">
                {media.map((m, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`relative aspect-square rounded-lg overflow-hidden border-2 ${i === activeIdx ? "border-accent" : "border-border hover:border-accent/40"}`}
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
            <p className="text-2xl font-bold text-accent mb-6">${product.price.toFixed(2)}</p>
            <p className="text-muted-foreground mb-6 leading-relaxed whitespace-pre-wrap">{product.description || "No description provided."}</p>

            {shopEnabled && (
              <div className="mb-4 flex flex-col sm:flex-row gap-3">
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

            {product.url && (
              <div className="space-y-2 mb-6">
                {shopEnabled && (
                  <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
                    <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                  </div>
                )}
                <a
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90"
                >
                  {shopEnabled ? "Pay with secure link →" : "Buy now with secure link →"}
                </a>
                <p className="text-xs text-muted-foreground text-center">Opens our hosted checkout in a new tab.</p>
              </div>
            )}

            <RequestToBuyForm
              product={product}
              userEmail={user?.email ?? ""}
              userName={(user as any)?.user_metadata?.full_name ?? ""}
              submitted={submitted}
              onSubmitted={() => setSubmitted(true)}
            />
          </div>
        </div>
      </main>
      <ShopFooter />
    </div>
  );
}

function RequestToBuyForm({
  product,
  userEmail,
  userName,
  submitted,
  onSubmitted,
}: {
  product: Product;
  userEmail: string;
  userName: string;
  submitted: boolean;
  onSubmitted: () => void;
}) {
  const [fullName, setFullName] = useState(userName);
  const [email, setEmail] = useState(userEmail);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => { if (userName && !fullName) setFullName(userName); }, [userName]);
  useEffect(() => { if (userEmail && !email) setEmail(userEmail); }, [userEmail]);

  if (submitted) {
    return (
      <div className="border border-accent/30 bg-accent/5 rounded-xl p-6">
        <p className="font-semibold mb-1">Request received</p>
        <p className="text-sm text-muted-foreground">Thanks — our team will follow up by email with availability and payment details.</p>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = [
      `Quick order request for ${product.name}`,
      `Phone: ${phone}`,
      `Delivery address: ${address}`,
      notes ? `Notes: ${notes}` : "",
    ].filter(Boolean).join("\n");
    inquiriesStore.add({
      productId: product.id,
      productName: product.name,
      name: fullName.trim().slice(0, 100) || "Guest",
      email: email.trim(),
      message: msg,
    });
    onSubmitted();
  };

  return (
    <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-6 space-y-3">
      <h2 className="font-bold text-lg">Request to buy</h2>
      <p className="text-xs text-muted-foreground">
        No payment is taken here. Submit your details and our team will follow up to confirm and send a secure checkout link.
      </p>
      <input required value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} placeholder="Full name" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
      <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} placeholder="Email" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
      <input required value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} placeholder="Phone number" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border" />
      <textarea required value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} placeholder="Delivery address" rows={3} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border resize-none" />
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Notes (optional)" rows={2} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border resize-none" />
      <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
        Send order request
      </button>
    </form>
  );
}
