import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import {
  listMyAddresses,
  createMyAddress,
  updateMyAddress,
  deleteMyAddress,
  setDefaultAddress,
} from "@/lib/addresses.functions";
import { COUNTRIES, STATES, countryCodeFromName } from "@/lib/countries";
import { MapPin, Plus, Pencil, Trash2, Star, Check, X, Search, Loader2 } from "lucide-react";

export const Route = createFileRoute("/addresses")({
  head: () => ({ meta: [
    { title: "Delivery Addresses — Remote Sphere Group" },
    { name: "description", content: "Manage the delivery addresses saved to your Remote Sphere Group account." },
    { property: "og:title", content: "Delivery Addresses — Remote Sphere Group" },
    { property: "og:description", content: "Manage your saved delivery addresses for Remote Sphere Group orders." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { redirect: "/addresses" } });
  },
  component: AddressesPage,
});

type Address = {
  id: string;
  label: string | null;
  recipient: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postal_code: string;
  country: string;
  is_default: boolean;
};

type FormState = Omit<Address, "id" | "is_default"> & { is_default: boolean };

const EMPTY: FormState = {
  label: "Home",
  recipient: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "United States",
  is_default: false,
};

const LOCAL_KEY = "rs_local_addresses_v1";

type LocalEntry = {
  recipient: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postal_code: string;
  country: string;
};

function loadLocal(): LocalEntry[] {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; }
}
function saveLocal(entry: LocalEntry) {
  const all = loadLocal();
  const key = `${entry.recipient}|${entry.line1}|${entry.postal_code}`.toLowerCase();
  const filtered = all.filter((a) => `${a.recipient}|${a.line1}|${a.postal_code}`.toLowerCase() !== key);
  filtered.unshift(entry);
  localStorage.setItem(LOCAL_KEY, JSON.stringify(filtered.slice(0, 10)));
}

type Suggestion = {
  display_name: string;
  address: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    neighbourhood?: string;
    suburb?: string;
    village?: string;
    town?: string;
    city?: string;
    municipality?: string;
    state?: string;
    region?: string;
    postcode?: string;
    country?: string;
    country_code?: string;
  };
};

function AddressesPage() {
  const list = useServerFn(listMyAddresses);
  const create = useServerFn(createMyAddress);
  const update = useServerFn(updateMyAddress);
  const del = useServerFn(deleteMyAddress);
  const setDefault = useServerFn(setDefaultAddress);

  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);

  // Address autocomplete
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const debounceRef = useRef<number | null>(null);

  const [localEntries, setLocalEntries] = useState<LocalEntry[]>([]);
  useEffect(() => { setLocalEntries(loadLocal()); }, []);

  const load = async () => {
    setLoading(true); setErr(null);
    try { const r = await list(); setItems(r.items as Address[]); }
    catch (e: any) { setErr(e?.message ?? "Failed to load addresses"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  // Datalists for recipient names + saved local addresses
  const recipientSuggestions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((a) => set.add(a.recipient));
    localEntries.forEach((a) => set.add(a.recipient));
    return Array.from(set).filter(Boolean);
  }, [items, localEntries]);

  // Run Nominatim search
  useEffect(() => {
    if (!showResults) return;
    if (query.trim().length < 3) { setResults([]); return; }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      setSearching(true);
      try {
        const cc = countryCodeFromName(form.country);
        const url = new URL("https://nominatim.openstreetmap.org/search");
        url.searchParams.set("q", query);
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("addressdetails", "1");
        url.searchParams.set("limit", "6");
        if (cc) url.searchParams.set("countrycodes", cc.toLowerCase());
        const res = await fetch(url.toString(), { headers: { "Accept-Language": "en" } });
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 350);
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
  }, [query, form.country, showResults]);

  const applySuggestion = (s: Suggestion) => {
    const a = s.address || {};
    const street = [a.house_number, a.road || a.pedestrian].filter(Boolean).join(" ").trim();
    const city = a.city || a.town || a.village || a.municipality || a.suburb || a.neighbourhood || "";
    const country = a.country || form.country;
    setForm((f) => ({
      ...f,
      line1: street || f.line1,
      city: city || f.city,
      state: a.state || a.region || f.state,
      postal_code: a.postcode || f.postal_code,
      country: country,
    }));
    setShowResults(false);
    setQuery("");
  };

  const applyLocal = (e: LocalEntry) => {
    setForm((f) => ({
      ...f,
      recipient: e.recipient,
      phone: e.phone ?? "",
      line1: e.line1,
      line2: e.line2 ?? "",
      city: e.city,
      state: e.state ?? "",
      postal_code: e.postal_code,
      country: e.country,
    }));
  };

  const onEdit = (a: Address) => {
    setEditing(a.id);
    setCreating(false);
    setForm({
      label: a.label ?? "",
      recipient: a.recipient,
      phone: a.phone ?? "",
      line1: a.line1,
      line2: a.line2 ?? "",
      city: a.city,
      state: a.state ?? "",
      postal_code: a.postal_code,
      country: a.country,
      is_default: a.is_default,
    });
  };

  const onCancel = () => { setEditing(null); setCreating(false); setForm(EMPTY); setQuery(""); setResults([]); };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const payload = {
        label: form.label?.trim() || null,
        recipient: form.recipient.trim(),
        phone: form.phone?.trim() || null,
        line1: form.line1.trim(),
        line2: form.line2?.trim() || null,
        city: form.city.trim(),
        state: form.state?.trim() || null,
        postal_code: form.postal_code.trim(),
        country: form.country.trim(),
        is_default: form.is_default,
      };
      if (editing) await update({ data: { id: editing, ...payload } });
      else await create({ data: payload });
      // Save to device for future autofill
      saveLocal({
        recipient: payload.recipient,
        phone: payload.phone ?? undefined,
        line1: payload.line1,
        line2: payload.line2 ?? undefined,
        city: payload.city,
        state: payload.state ?? undefined,
        postal_code: payload.postal_code,
        country: payload.country,
      });
      setLocalEntries(loadLocal());
      onCancel();
      await load();
    } catch (e: any) { setErr(e?.message ?? "Failed to save"); }
    finally { setBusy(false); }
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this address?")) return;
    try { await del({ data: { id } }); load(); }
    catch (e: any) { alert(e?.message ?? "Failed"); }
  };

  const onSetDefault = async (id: string) => {
    try { await setDefault({ data: { id } }); load(); }
    catch (e: any) { alert(e?.message ?? "Failed"); }
  };

  const showForm = creating || editing !== null;
  const stateOptions = STATES[form.country] ?? [];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-2">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold">Delivery addresses</h1>
            <p className="text-sm text-muted-foreground mt-1">Save where you'd like your orders delivered.</p>
          </div>
          {!showForm && (
            <button
              onClick={() => { setCreating(true); setEditing(null); setForm(EMPTY); }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-accent-foreground font-bold text-sm hover:opacity-90"
            >
              <Plus className="size-4" /> Add address
            </button>
          )}
        </div>

        {err && <div className="my-4 p-3 rounded-xl border border-destructive/30 bg-destructive/5 text-sm text-destructive">{err}</div>}

        {showForm && (
          <form onSubmit={onSubmit} autoComplete="on" className="bg-surface border border-border rounded-2xl p-6 mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg">{editing ? "Edit address" : "New address"}</h2>
              <button type="button" onClick={onCancel} className="text-muted-foreground hover:text-foreground" aria-label="Cancel">
                <X className="size-5" />
              </button>
            </div>

            {/* Saved on this device */}
            {!editing && localEntries.length > 0 && (
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-xs font-bold text-muted-foreground uppercase mb-2">Saved on this device</p>
                <div className="flex flex-wrap gap-2">
                  {localEntries.slice(0, 6).map((e, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => applyLocal(e)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-left max-w-[280px] truncate"
                      title={`${e.recipient} — ${e.line1}, ${e.city}`}
                    >
                      <span className="font-semibold">{e.recipient}</span>
                      <span className="text-muted-foreground"> · {e.line1}, {e.city}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Address search */}
            <div className="relative">
              <span className="block text-xs font-semibold text-muted-foreground mb-1">Search address</span>
              <div className="relative">
                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setShowResults(true); }}
                  onFocus={() => setShowResults(true)}
                  placeholder="Start typing a street, city or place…"
                  className="w-full pl-9 pr-9 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
                {searching && <Loader2 className="size-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
              </div>
              {showResults && results.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full bg-background border border-border rounded-lg shadow-lg max-h-72 overflow-auto">
                  {results.map((r, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => applySuggestion(r)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted border-b border-border last:border-0"
                      >
                        <MapPin className="inline size-3.5 mr-2 text-muted-foreground" />
                        {r.display_name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <datalist id="recipient-names">
              {recipientSuggestions.map((n) => <option key={n} value={n} />)}
            </datalist>
            <datalist id="state-options">
              {stateOptions.map((s) => <option key={s} value={s} />)}
            </datalist>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Label" value={form.label ?? ""} onChange={(v) => setForm({ ...form, label: v })} placeholder="Home, Office…" maxLength={40} />
              <Field label="Recipient name *" value={form.recipient} onChange={(v) => setForm({ ...form, recipient: v })} required maxLength={120} listId="recipient-names" autoComplete="name" />
              <Field label="Phone" value={form.phone ?? ""} onChange={(v) => setForm({ ...form, phone: v })} maxLength={40} autoComplete="tel" type="tel" />
              <CountryField value={form.country} onChange={(v) => setForm({ ...form, country: v })} />
              <Field className="sm:col-span-2" label="Address line 1 *" value={form.line1} onChange={(v) => setForm({ ...form, line1: v })} required maxLength={200} autoComplete="address-line1" />
              <Field className="sm:col-span-2" label="Address line 2" value={form.line2 ?? ""} onChange={(v) => setForm({ ...form, line2: v })} maxLength={200} autoComplete="address-line2" />
              <Field label="City *" value={form.city} onChange={(v) => setForm({ ...form, city: v })} required maxLength={100} autoComplete="address-level2" />
              <Field
                label={stateOptions.length ? "State / Region" : "State / Region"}
                value={form.state ?? ""}
                onChange={(v) => setForm({ ...form, state: v })}
                maxLength={100}
                listId={stateOptions.length ? "state-options" : undefined}
                autoComplete="address-level1"
              />
              <Field label="Postal code *" value={form.postal_code} onChange={(v) => setForm({ ...form, postal_code: v })} required maxLength={20} autoComplete="postal-code" />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
              Set as default delivery address
            </label>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl border border-border font-semibold text-sm hover:bg-muted">Cancel</button>
              <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-foreground font-bold text-sm hover:opacity-90 disabled:opacity-60">
                <Check className="size-4" /> {busy ? "Saving…" : editing ? "Save changes" : "Save address"}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">Address suggestions powered by OpenStreetMap.</p>
          </form>
        )}

        <div className="mt-8">
          {loading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : items.length === 0 && !showForm ? (
            <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
              <MapPin className="size-10 mx-auto mb-3 text-muted-foreground" />
              <p className="text-lg font-semibold mb-2">No saved addresses yet</p>
              <p className="text-sm text-muted-foreground">Add an address so checkout is one click away.</p>
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {items.map((a) => (
                <li key={a.id} className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="font-bold flex items-center gap-2">
                        {a.label || "Address"}
                        {a.is_default && (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent inline-flex items-center gap-1">
                            <Star className="size-3" /> Default
                          </span>
                        )}
                      </p>
                      <p className="text-sm font-semibold mt-1">{a.recipient}</p>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />
                    {a.city}{a.state ? `, ${a.state}` : ""} {a.postal_code}<br />
                    {a.country}
                    {a.phone ? <><br />{a.phone}</> : null}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-border">
                    {!a.is_default && (
                      <button onClick={() => onSetDefault(a.id)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-border hover:bg-muted inline-flex items-center gap-1.5">
                        <Star className="size-3.5" /> Set default
                      </button>
                    )}
                    <button onClick={() => onEdit(a)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-border hover:bg-muted inline-flex items-center gap-1.5">
                      <Pencil className="size-3.5" /> Edit
                    </button>
                    <button onClick={() => onDelete(a.id)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex items-center gap-1.5">
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <ShopFooter />
    </div>
  );
}

function Field({
  label, value, onChange, required, placeholder, maxLength, className, listId, autoComplete, type,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  listId?: string;
  autoComplete?: string;
  type?: string;
}) {
  return (
    <label className={`block text-sm ${className ?? ""}`}>
      <span className="block text-xs font-semibold text-muted-foreground mb-1">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        maxLength={maxLength}
        list={listId}
        autoComplete={autoComplete}
        className="w-full px-3 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/40"
      />
    </label>
  );
}

function CountryField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="block text-xs font-semibold text-muted-foreground mb-1">Country *</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        autoComplete="country-name"
        className="w-full px-3 py-2 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/40"
      >
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.name}>{c.name}</option>
        ))}
      </select>
    </label>
  );
}
