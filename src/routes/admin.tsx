import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  productsStore,
  jobsStore,
  inquiriesStore,
  applicationsStore,
  settingsStore,
  ADMIN_ACCESS_KEY,
  ADMIN_SESSION_KEY,
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
  type Job,
  type Inquiry,
  type Application,
  type Settings,
} from "@/lib/store";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — RemoteSpheregroup" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem(ADMIN_SESSION_KEY) === "1") {
      setAuthed(true);
    }
  }, []);

  const onLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (key.trim() === ADMIN_ACCESS_KEY) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      setAuthed(true);
      setError("");
    } else {
      setError("Invalid access key.");
    }
  };

  const onLogout = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAuthed(false);
    setKey("");
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
        <form onSubmit={onLogin} className="bg-surface border border-border rounded-2xl p-8 w-full max-w-sm shadow-sm">
          <h1 className="text-2xl font-bold mb-2">Admin Access</h1>
          <p className="text-sm text-muted-foreground mb-6">Enter the access key to continue.</p>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Access key"
            autoFocus
            className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent mb-3"
          />
          {error && <p className="text-sm text-destructive mb-3">{error}</p>}
          <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
            Enter
          </button>
          <p className="mt-3 text-xs text-muted-foreground text-center">
            Default access key: <span className="font-mono font-bold">{ADMIN_ACCESS_KEY}</span>
          </p>
          <Link to="/" className="block mt-4 text-center text-xs text-muted-foreground hover:text-accent">
            ← Back home
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="font-display text-2xl font-bold italic">REMOTESPHERE</Link>
            <span className="text-xs uppercase tracking-wider px-2 py-1 rounded bg-accent/10 text-accent font-bold">Admin</span>
          </div>
          <button onClick={onLogout} className="text-sm font-medium hover:text-accent">Sign out</button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-16">
        <SettingsAdmin />
        <ApplicationsAdmin />
        <InquiriesAdmin />
        <ProductsAdmin />
        <JobsAdmin />
      </main>
    </div>
  );
}

function SettingsAdmin() {
  const [settings, setSettings] = useState<Settings>({ shopEnabled: true });

  useEffect(() => {
    const sync = () => setSettings(settingsStore.get());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <section>
      <h2 className="text-2xl font-bold mb-6">Settings</h2>
      <div className="bg-surface border border-border rounded-2xl p-6 flex items-center justify-between gap-6">
        <div>
          <p className="font-bold">Shop checkout</p>
          <p className="text-sm text-muted-foreground">When off, the shop stays browsable but the "Request to buy" form is hidden.</p>
        </div>
        <button
          onClick={() => settingsStore.set({ shopEnabled: !settings.shopEnabled })}
          className={`px-5 py-2.5 rounded-full font-bold text-sm ${settings.shopEnabled ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground border border-border"}`}
        >
          {settings.shopEnabled ? "ON" : "OFF"}
        </button>
      </div>
    </section>
  );
}

function ApplicationsAdmin() {
  const [items, setItems] = useState<Application[]>([]);

  useEffect(() => {
    const sync = () => setItems(applicationsStore.list());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <section>
      <h2 className="text-2xl font-bold mb-2">Job Applications</h2>
      <p className="text-sm text-muted-foreground mb-6">Submitted via the Apply page.</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No applications yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div>
                  <p className="font-bold">{a.name} <span className="text-muted-foreground font-normal">— {a.roleTitle}</span></p>
                  <p className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
                <button onClick={() => applicationsStore.remove(a.id)} className="text-sm text-destructive hover:underline">Delete</button>
              </div>
              <p className="text-sm">📧 <a href={`mailto:${a.email}`} className="hover:text-accent">{a.email}</a> · 📞 <a href={`tel:${a.phone}`} className="hover:text-accent">{a.phone}</a></p>
              {(a.cityState || a.country) && (
                <p className="text-sm text-muted-foreground mt-1">📍 {[a.cityState, a.country].filter(Boolean).join(", ")}</p>
              )}
              <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground mt-3">
                {a.workSchedule && <p><span className="font-semibold text-foreground">Schedule:</span> {a.workSchedule}</p>}
                {a.startDate && <p><span className="font-semibold text-foreground">Start:</span> {a.startDate}</p>}
                {a.desiredSalary && <p><span className="font-semibold text-foreground">Salary:</span> {a.desiredSalary}</p>}
                {a.yearsExperience && <p><span className="font-semibold text-foreground">Experience:</span> {a.yearsExperience}</p>}
                {a.hasRemoteExperience && <p><span className="font-semibold text-foreground">Remote exp:</span> {a.hasRemoteExperience}</p>}
                {a.recentEmployer && <p><span className="font-semibold text-foreground">Employer:</span> {a.recentEmployer}</p>}
                {a.jobTitle && <p><span className="font-semibold text-foreground">Title:</span> {a.jobTitle}</p>}
                {a.hasInternetAndComputer && <p><span className="font-semibold text-foreground">Equipment:</span> {a.hasInternetAndComputer}</p>}
                {a.legallyAuthorized && <p><span className="font-semibold text-foreground">Authorized:</span> {a.legallyAuthorized}</p>}
                {a.resumeName && <p><span className="font-semibold text-foreground">Resume:</span> {a.resumeName}</p>}
                {a.idName && <p><span className="font-semibold text-foreground">ID:</span> {a.idName}</p>}
              </div>
              {a.relevantSkills && <p className="text-sm text-muted-foreground mt-3"><span className="font-semibold text-foreground">Skills: </span>{a.relevantSkills}</p>}
              {a.message && <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap"><span className="font-semibold text-foreground">Message: </span>{a.message}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InquiriesAdmin() {
  const [items, setItems] = useState<Inquiry[]>([]);

  useEffect(() => {
    const sync = () => setItems(inquiriesStore.list());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <section>
      <h2 className="text-2xl font-bold mb-2">Purchase Requests</h2>
      <p className="text-sm text-muted-foreground mb-6">Inquiries submitted from product pages. No payment data is collected.</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No purchase requests yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.id} className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div>
                  <p className="font-bold">{i.name} <span className="text-muted-foreground font-normal">— {i.productName}</span></p>
                  <p className="text-xs text-muted-foreground">{new Date(i.createdAt).toLocaleString()}</p>
                </div>
                <button onClick={() => inquiriesStore.remove(i.id)} className="text-sm text-destructive hover:underline">Delete</button>
              </div>
              <p className="text-sm">📧 <a href={`mailto:${i.email}`} className="hover:text-accent">{i.email}</a></p>
              {i.message && <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap">{i.message}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ProductForm = {
  name: string;
  price: string;
  description: string;
  image: string;
  url: string;
  category: ProductCategory;
};

function ProductsAdmin() {
  const [items, setItems] = useState<Product[]>([]);
  const [shopEnabled, setShopEnabled] = useState(true);
  const [form, setForm] = useState<ProductForm>({
    name: "",
    price: "",
    description: "",
    image: "",
    url: "",
    category: PRODUCT_CATEGORIES[0],
  });
  const [editing, setEditing] = useState<Record<string, ProductForm>>({});

  useEffect(() => {
    const sync = () => {
      setItems(productsStore.list());
      setShopEnabled(settingsStore.get().shopEnabled);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;
    productsStore.add({
      name: form.name.trim().slice(0, 100),
      price: parseFloat(form.price) || 0,
      description: form.description.trim().slice(0, 500),
      category: form.category,
      image: form.image.trim() || undefined,
      url: form.url.trim() || undefined,
    });
    setForm({ name: "", price: "", description: "", image: "", url: "", category: PRODUCT_CATEGORIES[0] });
  };

  const startEdit = (p: Product) =>
    setEditing((e) => ({
      ...e,
      [p.id]: {
        name: p.name,
        price: String(p.price),
        description: p.description,
        image: p.image || "",
        url: p.url || "",
        category: p.category,
      },
    }));
  const cancelEdit = (id: string) =>
    setEditing((e) => {
      const { [id]: _omit, ...rest } = e;
      return rest;
    });
  const saveEdit = (id: string) => {
    const v = editing[id];
    if (!v?.name.trim()) return;
    productsStore.update(id, {
      name: v.name.trim().slice(0, 100),
      price: parseFloat(v.price) || 0,
      description: v.description.trim().slice(0, 500),
      category: v.category,
      image: v.image.trim() || undefined,
      url: v.url.trim() || undefined,
    });
    cancelEdit(id);
  };

  return (
    <section>
      <h2 className="text-2xl font-bold mb-2">Products</h2>
      <p className="text-sm text-muted-foreground mb-6">
        {shopEnabled
          ? "Shop checkout is ON. Products use the built-in 'Request to buy' form unless a payment link is provided."
          : "Shop checkout is OFF. Add a payment / product URL below so visitors can still buy via your hosted Stripe / Gumroad / external link."}
      </p>
      <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-6 mb-8 grid sm:grid-cols-2 gap-4">
        <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <input required type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price (USD)" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })} className="px-4 py-3 rounded-xl bg-background border border-border">
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="Image URL (optional)" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="Payment / Product URL (optional, e.g. Stripe payment link)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />
        <textarea required maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" rows={3} className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border resize-none" />
        <button type="submit" className="sm:col-span-2 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
          Add product
        </button>
      </form>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No products yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((p) => {
            const e = editing[p.id];
            if (e) {
              return (
                <li key={p.id} className="bg-surface border border-accent/40 rounded-xl p-4 grid sm:grid-cols-2 gap-3">
                  <input maxLength={100} value={e.name} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, name: ev.target.value } }))} placeholder="Name" className="px-3 py-2 rounded-lg bg-background border border-border" />
                  <input type="number" step="0.01" min="0" value={e.price} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, price: ev.target.value } }))} placeholder="Price" className="px-3 py-2 rounded-lg bg-background border border-border" />
                  <select value={e.category} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, category: ev.target.value as ProductCategory } }))} className="px-3 py-2 rounded-lg bg-background border border-border">
                    {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input value={e.image} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, image: ev.target.value } }))} placeholder="Image URL" className="px-3 py-2 rounded-lg bg-background border border-border" />
                  <input value={e.url} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, url: ev.target.value } }))} placeholder="Payment / Product URL" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border" />
                  <textarea maxLength={500} rows={2} value={e.description} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, description: ev.target.value } }))} placeholder="Description" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border resize-none" />
                  <div className="sm:col-span-2 flex gap-2 justify-end">
                    <button onClick={() => cancelEdit(p.id)} className="text-sm px-4 py-2 rounded-lg border border-border hover:bg-muted">Cancel</button>
                    <button onClick={() => saveEdit(p.id)} className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground font-bold hover:opacity-90">Save</button>
                  </div>
                </li>
              );
            }
            return (
              <li key={p.id} className="flex items-center gap-4 bg-surface border border-border rounded-xl p-4">
                {p.image && <img src={p.image} alt="" className="size-14 object-cover rounded-lg" />}
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{p.category}</p>
                  <p className="text-sm text-accent">${p.price.toFixed(2)} {p.url && <span className="ml-2 text-[10px] text-muted-foreground uppercase">· payment link</span>}</p>
                </div>
                <button onClick={() => startEdit(p)} className="text-sm text-accent hover:underline">Edit</button>
                <button onClick={() => productsStore.remove(p.id)} className="text-sm text-destructive hover:underline">Delete</button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function JobsAdmin() {
  const [items, setItems] = useState<Job[]>([]);
  const [form, setForm] = useState({ title: "", blurb: "", type: "Full-time · Remote", image: "" });
  const [editing, setEditing] = useState<Record<string, { title: string; blurb: string; type: string; image: string }>>({});

  useEffect(() => {
    const sync = () => setItems(jobsStore.list());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    jobsStore.add({
      title: form.title.trim().slice(0, 100),
      blurb: form.blurb.trim().slice(0, 300),
      type: form.type.trim().slice(0, 60),
      image: form.image.trim() || undefined,
    });
    setForm({ title: "", blurb: "", type: "Full-time · Remote", image: "" });
  };

  const startEdit = (j: Job) =>
    setEditing((e) => ({ ...e, [j.id]: { title: j.title, blurb: j.blurb, type: j.type, image: j.image || "" } }));
  const cancelEdit = (id: string) =>
    setEditing((e) => {
      const { [id]: _omit, ...rest } = e;
      return rest;
    });
  const saveEdit = (id: string) => {
    const v = editing[id];
    if (!v?.title.trim()) return;
    jobsStore.update(id, {
      title: v.title.trim().slice(0, 100),
      blurb: v.blurb.trim().slice(0, 300),
      type: v.type.trim().slice(0, 60),
      image: v.image.trim() || undefined,
    });
    cancelEdit(id);
  };

  return (
    <section>
      <h2 className="text-2xl font-bold mb-2">Featured Opportunities</h2>
      <p className="text-sm text-muted-foreground mb-6">Custom job posts appear above the default listings on the homepage. The application form already includes 20 standard remote positions — add new ones here to extend the list.</p>
      <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-6 mb-8 grid sm:grid-cols-2 gap-4">
        <input required maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Job title" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <input maxLength={60} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} placeholder="Type (e.g. Full-time · Remote)" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="Image URL (optional)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />
        <textarea maxLength={300} value={form.blurb} onChange={(e) => setForm({ ...form, blurb: e.target.value })} placeholder="Short description" rows={3} className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border resize-none" />
        <button type="submit" className="sm:col-span-2 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
          Add job offer
        </button>
      </form>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No custom job posts yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((j) => {
            const e = editing[j.id];
            if (e) {
              return (
                <li key={j.id} className="bg-surface border border-accent/40 rounded-xl p-4 grid sm:grid-cols-2 gap-3">
                  <input maxLength={100} value={e.title} onChange={(ev) => setEditing((s) => ({ ...s, [j.id]: { ...e, title: ev.target.value } }))} placeholder="Title" className="px-3 py-2 rounded-lg bg-background border border-border" />
                  <input maxLength={60} value={e.type} onChange={(ev) => setEditing((s) => ({ ...s, [j.id]: { ...e, type: ev.target.value } }))} placeholder="Type" className="px-3 py-2 rounded-lg bg-background border border-border" />
                  <input value={e.image} onChange={(ev) => setEditing((s) => ({ ...s, [j.id]: { ...e, image: ev.target.value } }))} placeholder="Image URL" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border" />
                  <textarea maxLength={300} rows={2} value={e.blurb} onChange={(ev) => setEditing((s) => ({ ...s, [j.id]: { ...e, blurb: ev.target.value } }))} placeholder="Short description" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border resize-none" />
                  <div className="sm:col-span-2 flex gap-2 justify-end">
                    <button onClick={() => cancelEdit(j.id)} className="text-sm px-4 py-2 rounded-lg border border-border hover:bg-muted">Cancel</button>
                    <button onClick={() => saveEdit(j.id)} className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground font-bold hover:opacity-90">Save</button>
                  </div>
                </li>
              );
            }
            return (
              <li key={j.id} className="flex items-center gap-4 bg-surface border border-border rounded-xl p-4">
                {j.image && <img src={j.image} alt="" className="size-14 object-cover rounded-lg" />}
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{j.title}</p>
                  <p className="text-xs text-accent uppercase tracking-wider">{j.type}</p>
                </div>
                <button onClick={() => startEdit(j)} className="text-sm text-accent hover:underline">Edit</button>
                <button onClick={() => jobsStore.remove(j.id)} className="text-sm text-destructive hover:underline">Delete</button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
