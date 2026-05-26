import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sparkles, Loader2, Trash2 } from "lucide-react";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { MediaFilePicker } from "@/components/MediaFilePicker";
import { useAuth } from "@/lib/auth";
import { useIsSeller } from "@/lib/useUserRoles";
import {
  productsStore,
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
} from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { generateProductDescription } from "@/lib/sellers.functions";

export const Route = createFileRoute("/sell")({
  head: () => ({
    meta: [
      { title: "Add products — Sphere Store" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SellPage,
});

type Form = {
  name: string;
  price: string;
  discountPrice: string;
  description: string;
  image: string;
  images: string;
  videos: string;
  stock: string;
  url: string;
  category: ProductCategory | "";
};
const EMPTY: Form = {
  name: "", price: "", discountPrice: "", description: "", image: "",
  images: "", videos: "", stock: "", url: "", category: "",
};

function splitLines(s: string) {
  return s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}
function appendLines(existing: string, urls: string[]) {
  const cur = existing.trim();
  const next = urls.join("\n");
  return cur ? `${cur}\n${next}` : next;
}

function SellPage() {
  const { user, loading: authLoading } = useAuth();
  const { isSeller, loading: roleLoading } = useIsSeller();
  const navigate = useNavigate();
  const [form, setForm] = useState<Form>(EMPTY);
  const [mine, setMine] = useState<Product[]>([]);
  const [genBusy, setGenBusy] = useState(false);
  const genDesc = useServerFn(generateProductDescription);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  // Load only the products owned by the current user.
  const loadMine = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("products")
      .select("*")
      .is("deleted_at", null)
      .eq("created_by", user.id)
      .order("created_at", { ascending: false });
    setMine(
      (data ?? []).map((r: any) => ({
        id: r.id,
        name: r.name,
        price: (r.price_cents ?? 0) / 100,
        description: r.description ?? undefined,
        category: r.category ?? undefined,
        image: r.image ?? undefined,
        images: r.images ?? [],
        videos: r.videos ?? [],
        stock: r.stock,
        url: r.url ?? undefined,
      })),
    );
  };
  useEffect(() => { void loadMine(); }, [user]);
  useEffect(() => {
    const sync = () => { void loadMine(); };
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const stockNum = form.stock.trim() === "" ? null : Math.max(0, Math.floor(Number(form.stock) || 0));
    const discountNum = form.discountPrice.trim() === "" ? null : Math.max(0, parseFloat(form.discountPrice) || 0);
    try {
      await productsStore.add({
        name: form.name.trim().slice(0, 100),
        price: parseFloat(form.price) || 0,
        discountPrice: discountNum,
        description: form.description.trim().slice(0, 5000) || undefined,
        category: (form.category || undefined) as ProductCategory | undefined,
        image: form.image.trim() || undefined,
        images: splitLines(form.images).slice(0, 12),
        videos: splitLines(form.videos).slice(0, 6),
        stock: stockNum,
        url: form.url.trim() || undefined,
      });
      setForm(EMPTY);
      toast.success("Product added to the store");
      loadMine();
    } catch (err: any) {
      toast.error(err?.message ?? "Could not add product");
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Send this product to the recycle bin?")) return;
    try {
      await productsStore.remove(id);
      toast.success("Moved to recycle bin");
      loadMine();
    } catch (err: any) {
      toast.error(err?.message ?? "Could not delete");
    }
  };

  const autoGenerate = async () => {
    if (!form.name.trim()) {
      toast.error("Enter a product name first");
      return;
    }
    setGenBusy(true);
    try {
      const r = await genDesc({
        data: {
          name: form.name.trim(),
          category: form.category || undefined,
          hints: form.description.trim() || undefined,
        },
      });
      setForm((f) => ({ ...f, description: r.description }));
      toast.success("Description generated");
    } catch (err: any) {
      toast.error(err?.message ?? "Generation failed");
    } finally {
      setGenBusy(false);
    }
  };

  const status = useMemo(() => {
    if (authLoading || roleLoading) return "loading" as const;
    if (!user) return "loggedOut" as const;
    if (!isSeller) return "notApproved" as const;
    return "ok" as const;
  }, [authLoading, roleLoading, user, isSeller]);

  return (
    <div className="min-h-screen bg-background">
      <ShopHeader />
      <main className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Add products</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Approved sellers can list products in the Sphere Store. You only see and manage your own listings here.
        </p>

        {status === "loading" && (
          <p className="mt-8 text-sm text-muted-foreground">Loading…</p>
        )}

        {status === "notApproved" && (
          <div className="mt-8 bg-surface border border-border rounded-2xl p-6">
            <h2 className="font-bold text-lg">You're not approved to add products yet</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Selling on Sphere Store is invitation-only. Please contact an admin to be approved.
              Once granted, this page will let you list your own products.
            </p>
            <Link to="/shop" className="inline-block mt-4 px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-bold">
              Back to shop
            </Link>
          </div>
        )}

        {status === "ok" && (
          <>
            <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-6 mt-8 grid sm:grid-cols-2 gap-4">
              <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name *" className="px-4 py-3 rounded-xl bg-background border border-border" />
              <input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price USD" className="px-4 py-3 rounded-xl bg-background border border-border" />
              <input type="number" step="0.01" min="0" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} placeholder="Discount / sale price (optional)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory | "" })} className="px-4 py-3 rounded-xl bg-background border border-border">
                <option value="">— No category —</option>
                {PRODUCT_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
              <input type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="Stock (blank = unlimited)" className="px-4 py-3 rounded-xl bg-background border border-border" />

              <div className="sm:col-span-2 space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Main image</label>
                <MediaFilePicker accept="image/*" label="Upload main image" onAdd={(urls) => setForm((f) => ({ ...f, image: urls[0] ?? f.image }))} />
                {form.image && <img src={form.image} alt="" className="size-20 rounded-lg object-cover border border-border" />}
                <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="…or paste image URL" className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs" />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Gallery images</label>
                <MediaFilePicker accept="image/*" label="Upload gallery images" onAdd={(urls) => setForm((f) => ({ ...f, images: appendLines(f.images, urls) }))} />
                <textarea rows={2} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="…or paste URLs, one per line" className="w-full px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Videos</label>
                <MediaFilePicker accept="video/*" maxMb={10} label="Upload videos" onAdd={(urls) => setForm((f) => ({ ...f, videos: appendLines(f.videos, urls) }))} />
                <textarea rows={2} value={form.videos} onChange={(e) => setForm({ ...form, videos: e.target.value })} placeholder="…or paste URLs, one per line" className="w-full px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
              </div>
              <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="Payment / Product URL (optional)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Description</label>
                  <button type="button" onClick={autoGenerate} disabled={genBusy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-accent text-accent text-xs font-bold hover:bg-accent/10 disabled:opacity-60">
                    {genBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                    {genBusy ? "Generating…" : "Auto-generate"}
                  </button>
                </div>
                <textarea maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe your product, or click Auto-generate" rows={6} className="w-full px-4 py-3 rounded-xl bg-background border border-border resize-y" />
              </div>

              <button type="submit" className="sm:col-span-2 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
                Add product
              </button>
            </form>

            <h2 className="font-bold text-xl mt-12 mb-4">Your products</h2>
            {mine.length === 0 ? (
              <p className="text-sm text-muted-foreground">You haven't listed any products yet.</p>
            ) : (
              <ul className="grid sm:grid-cols-2 gap-4">
                {mine.map((p) => (
                  <li key={p.id} className="bg-surface border border-border rounded-2xl p-4 flex gap-4">
                    {p.image ? (
                      <img src={p.image} alt="" className="size-20 rounded-lg object-cover" />
                    ) : (
                      <div className="size-20 rounded-lg bg-muted" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">${p.price.toFixed(2)}{p.category ? ` · ${p.category}` : ""}</p>
                      {p.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.description}</p>}
                    </div>
                    <button onClick={() => remove(p.id)} title="Delete" className="size-9 inline-flex items-center justify-center rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10 self-start">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
