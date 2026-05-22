import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import {
  getMyWallet,
  listMyPaymentMethods,
  addPaymentMethod,
  removePaymentMethod,
  setDefaultPaymentMethod,
  topupWallet,
  listMyTransactions,
} from "@/lib/wallet.functions";
import { CreditCard, Plus, Trash2, Star, ArrowDownCircle, ArrowUpCircle, Wallet as WalletIcon } from "lucide-react";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — Remote Sphere Group" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WalletPage,
});

type Card = { id: string; brand: string; last4: string; exp_month: number; exp_year: number; cardholder: string | null; is_default: boolean };
type Tx = { id: string; type: string; amount_cents: number; description: string | null; created_at: string; status: string };

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function WalletPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const fetchWallet = useServerFn(getMyWallet);
  const fetchCards = useServerFn(listMyPaymentMethods);
  const fetchTxs = useServerFn(listMyTransactions);
  const addCard = useServerFn(addPaymentMethod);
  const removeCard = useServerFn(removePaymentMethod);
  const setDefault = useServerFn(setDefaultPaymentMethod);
  const topup = useServerFn(topupWallet);

  const [balance, setBalance] = useState(0);
  const [cards, setCards] = useState<Card[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showTopup, setShowTopup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", search: { redirect: "/wallet" } });
  }, [user, loading, navigate]);

  const refresh = async () => {
    try {
      const [w, c, t] = await Promise.all([fetchWallet(), fetchCards(), fetchTxs()]);
      setBalance(w.balance_cents);
      setCards(c.items as Card[]);
      setTxs(t.items as Tx[]);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (user) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12 space-y-10">
        <header>
          <h1 className="text-3xl md:text-4xl font-bold">Your wallet</h1>
          
        </header>

        {/* Balance */}
        <section className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground rounded-3xl p-8 shadow-lg">
          <div className="flex items-center gap-2 text-sm uppercase tracking-wider opacity-80"><WalletIcon className="size-4" /> Available balance</div>
          <div className="text-5xl font-black mt-2">{fmt(balance)}</div>
          {(() => {
            const pending = txs.filter((t) => t.type === "topup" && t.status === "pending").reduce((n, t) => n + t.amount_cents, 0);
            return pending > 0 ? (
              <div className="mt-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-background/15 border border-primary-foreground/20 rounded-full px-3 py-1.5">
                {fmt(pending)} pending — unavailable until confirmed
              </div>
            ) : null;
          })()}
          <div className="mt-6 flex gap-3 flex-wrap">
            <button onClick={() => { setErr(null); setShowTopup(true); }} className="bg-accent text-accent-foreground px-6 py-3 rounded-full font-bold inline-flex items-center gap-2"><Plus className="size-4" /> Top up</button>
            <Link to="/shop" className="bg-background/10 hover:bg-background/20 px-6 py-3 rounded-full font-bold border border-primary-foreground/20">Shop now</Link>
          </div>
        </section>

        {/* Cards */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">Saved cards</h2>
            <button onClick={() => { setErr(null); setShowAdd(true); }} className="text-sm font-bold text-accent hover:underline inline-flex items-center gap-1"><Plus className="size-4" /> Add card</button>
          </div>
          {cards.length === 0 ? (
            <p className="text-sm text-muted-foreground bg-surface border border-dashed border-border rounded-xl p-6 text-center">No saved cards yet. Add one to top up your balance.</p>
          ) : (
            <ul className="space-y-3">
              {cards.map((c) => (
                <li key={c.id} className="flex items-center gap-4 bg-surface border border-border rounded-xl p-4">
                  <div className="size-12 rounded-lg bg-muted inline-flex items-center justify-center"><CreditCard className="size-5" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{c.brand} •••• {c.last4} {c.is_default && <span className="ml-2 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent">Default</span>}</p>
                    <p className="text-xs text-muted-foreground">{c.cardholder} · Exp {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}</p>
                  </div>
                  {!c.is_default && (
                    <button onClick={async () => { await setDefault({ data: { id: c.id } }); refresh(); }} className="text-xs font-bold inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-border hover:bg-muted"><Star className="size-3.5" /> Default</button>
                  )}
                  <button onClick={async () => { if (confirm("Remove this card?")) { await removeCard({ data: { id: c.id } }); refresh(); } }} className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted text-destructive"><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Transactions */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Recent transactions</h2>
          {txs.length === 0 ? (
            <p className="text-sm text-muted-foreground bg-surface border border-dashed border-border rounded-xl p-6 text-center">No transactions yet.</p>
          ) : (
            <ul className="space-y-2">
              {txs.map((t) => {
                const positive = t.amount_cents > 0;
                const pending = t.status === "pending";
                return (
                  <li key={t.id} className={`flex items-center gap-3 bg-surface border rounded-xl p-4 ${pending ? "border-amber-500/40" : "border-border"}`}>
                    <div className={`size-10 rounded-full inline-flex items-center justify-center ${positive ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                      {positive ? <ArrowDownCircle className="size-5" /> : <ArrowUpCircle className="size-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate flex items-center gap-2">
                        {t.description ?? t.type}
                        {pending && <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">Unavailable</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()} · {t.type}{pending ? " · processing" : ""}</p>
                    </div>
                    <p className={`font-bold ${pending ? "text-muted-foreground line-through" : positive ? "text-emerald-600" : "text-rose-600"}`}>{positive ? "+" : ""}{fmt(t.amount_cents)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {showAdd && (
        <AddCardModal
          busy={busy}
          err={err}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            setBusy(true); setErr(null);
            try { await addCard({ data: v }); setShowAdd(false); refresh(); }
            catch (e: any) { setErr(e?.message ?? "Could not add card"); }
            finally { setBusy(false); }
          }}
        />
      )}
      {showTopup && (
        <TopupModal
          cards={cards}
          busy={busy}
          err={err}
          onClose={() => setShowTopup(false)}
          onSubmit={async (v) => {
            setBusy(true); setErr(null);
            try { const r = await topup({ data: v }); setBalance(r.balance_cents); setShowTopup(false); refresh(); }
            catch (e: any) { setErr(e?.message ?? "Top-up failed"); }
            finally { setBusy(false); }
          }}
        />
      )}

      <ShopFooter />
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-background border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-xl font-bold mb-4">{title}</h3>
        {children}
      </div>
    </div>
  );
}

type CardInput = {
  number: string; expMonth: number; expYear: number; cvc: string;
  cardholder: string; makeDefault: boolean;
  billingAddressLine1: string; billingAddressLine2?: string;
  billingCity: string; billingState?: string;
  billingPostalCode: string; billingCountry: string;
};

function AddCardModal({ onClose, onSubmit, busy, err }: { onClose: () => void; onSubmit: (v: CardInput) => void; busy: boolean; err: string | null }) {
  const [number, setNumber] = useState("");
  const [mm, setMm] = useState("");
  const [yy, setYy] = useState("");
  const [cvc, setCvc] = useState("");
  const [cardholder, setCardholder] = useState("");
  const [makeDefault, setMakeDefault] = useState(true);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postal, setPostal] = useState("");
  const [country, setCountry] = useState("");
  const [localErr, setLocalErr] = useState<string | null>(null);

  const detectBrand = (digits: string): string => {
    if (/^4/.test(digits)) return "Visa";
    if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
    if (/^3[47]/.test(digits)) return "Amex";
    if (/^6(011|5)/.test(digits)) return "Discover";
    if (/^3(0[0-5]|[689])/.test(digits)) return "Diners";
    if (/^35/.test(digits)) return "JCB";
    if (/^62/.test(digits)) return "UnionPay";
    return digits.length > 0 ? "Card" : "";
  };

  const formatCardNumber = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    const brand = detectBrand(digits);
    if (brand === "Amex") {
      const d = digits.slice(0, 15);
      return [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(" ");
    }
    const d = digits.slice(0, 19);
    return d.replace(/(.{4})/g, "$1 ").trim();
  };

  const digits = number.replace(/\D/g, "");
  const brand = detectBrand(digits);
  const brandStyles: Record<string, string> = {
    Visa: "bg-[#1a1f71] text-white",
    Mastercard: "bg-gradient-to-r from-[#eb001b] to-[#f79e1b] text-white",
    Amex: "bg-[#2e77bb] text-white",
    Discover: "bg-[#ff6000] text-white",
    Diners: "bg-[#0079be] text-white",
    JCB: "bg-[#0e4c96] text-white",
    UnionPay: "bg-[#e21836] text-white",
    Card: "bg-muted text-foreground",
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    const month = parseInt(mm, 10);
    let year = parseInt(yy, 10);
    if (digits.length < 12) { setLocalErr("Card number must be at least 12 digits."); return; }
    if (!Number.isFinite(month) || month < 1 || month > 12) { setLocalErr("Expiry month must be 01–12."); return; }
    if (!Number.isFinite(year)) { setLocalErr("Enter a valid expiry year."); return; }
    if (year < 100) year += 2000;
    const now = new Date();
    const thisYear = now.getFullYear();
    const thisMonth = now.getMonth() + 1;
    if (year < thisYear || year > thisYear + 30) { setLocalErr(`Expiry year must be between ${thisYear} and ${thisYear + 30}.`); return; }
    if (year === thisYear && month < thisMonth) { setLocalErr("This card is expired."); return; }
    onSubmit({
      number: digits, expMonth: month, expYear: year, cvc, cardholder, makeDefault,
      billingAddressLine1: line1, billingAddressLine2: line2,
      billingCity: city, billingState: state,
      billingPostalCode: postal, billingCountry: country,
    });
  };

  const friendlyErr = (() => {
    const raw = localErr ?? err;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed[0]?.message) return parsed.map((e: any) => e.message).join(" · ");
    } catch {}
    return raw;
  })();

  return (
    <Modal title="Add a card" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 max-h-[75vh] overflow-y-auto">
        <input required value={cardholder} onChange={(e) => setCardholder(e.target.value)} placeholder="Cardholder name" className="w-full px-4 py-3 rounded-xl bg-surface border border-border" />
        <div className="relative">
          <input required value={number} onChange={(e) => setNumber(formatCardNumber(e.target.value))} placeholder="Card number" inputMode="numeric" maxLength={brand === "Amex" ? 17 : 23} className="w-full px-4 py-3 pr-24 rounded-xl bg-surface border border-border font-mono tracking-wider" />
          {brand && (
            <span className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md ${brandStyles[brand]}`}>{brand}</span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3">
          <input required value={mm} onChange={(e) => setMm(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="MM" inputMode="numeric" maxLength={2} className="px-4 py-3 rounded-xl bg-surface border border-border font-mono" />
          <input required value={yy} onChange={(e) => setYy(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="YY" inputMode="numeric" maxLength={4} className="px-4 py-3 rounded-xl bg-surface border border-border font-mono" />
          <input required value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, brand === "Amex" ? 4 : 3))} placeholder="CVC" inputMode="numeric" maxLength={4} className="px-4 py-3 rounded-xl bg-surface border border-border font-mono" />
        </div>

        <div className="pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Billing address <span className="font-normal normal-case text-muted-foreground/70">(optional)</span></p>
          <div className="space-y-3">
            <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Address line 1" className="w-full px-4 py-3 rounded-xl bg-surface border border-border" />
            <input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Address line 2 (optional)" className="w-full px-4 py-3 rounded-xl bg-surface border border-border" />
            <div className="grid grid-cols-2 gap-3">
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="px-4 py-3 rounded-xl bg-surface border border-border" />
              <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State / Region" className="px-4 py-3 rounded-xl bg-surface border border-border" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input value={postal} onChange={(e) => setPostal(e.target.value)} placeholder="Postal code" className="px-4 py-3 rounded-xl bg-surface border border-border" />
              <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="px-4 py-3 rounded-xl bg-surface border border-border" />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm pt-1">
          <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} /> Set as default
        </label>
        {friendlyErr && <p className="text-sm text-destructive">{friendlyErr}</p>}
        
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-lg border border-border font-semibold">Cancel</button>
          <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-bold disabled:opacity-60">{busy ? "Saving…" : "Save card"}</button>
        </div>
      </form>
    </Modal>
  );
}

function TopupModal({ cards, onClose, onSubmit, busy, err }: { cards: Card[]; onClose: () => void; onSubmit: (v: { amountCents: number; paymentMethodId: string }) => void; busy: boolean; err: string | null }) {
  const [amount, setAmount] = useState("25");
  const [pm, setPm] = useState(cards.find((c) => c.is_default)?.id ?? cards[0]?.id ?? "");

  if (cards.length === 0) {
    return (
      <Modal title="Top up balance" onClose={onClose}>
        <p className="text-sm text-muted-foreground mb-4">Add a payment method first to top up your balance.</p>
        <button onClick={onClose} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold">Close</button>
      </Modal>
    );
  }

  return (
    <Modal title="Top up balance" onClose={onClose}>
      <form
        onSubmit={(e) => { e.preventDefault(); onSubmit({ amountCents: Math.round(parseFloat(amount) * 100), paymentMethodId: pm }); }}
        className="space-y-4"
      >
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Amount (USD)</label>
          <input required type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full px-4 py-3 rounded-xl bg-surface border border-border text-2xl font-bold" />
          <div className="mt-2 flex flex-wrap gap-2">
            {[10, 25, 50, 100].map((v) => (
              <button type="button" key={v} onClick={() => setAmount(String(v))} className="text-xs px-3 py-1.5 rounded-full border border-border hover:bg-muted font-semibold">${v}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Card</label>
          <select required value={pm} onChange={(e) => setPm(e.target.value)} className="mt-1 w-full px-4 py-3 rounded-xl bg-surface border border-border">
            {cards.map((c) => (
              <option key={c.id} value={c.id}>{c.brand} •••• {c.last4} (exp {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)})</option>
            ))}
          </select>
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-lg border border-border font-semibold">Cancel</button>
          <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-accent text-accent-foreground font-bold disabled:opacity-60">{busy ? "Processing…" : "Top up"}</button>
        </div>
      </form>
    </Modal>
  );
}
