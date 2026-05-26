import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useAuth } from "@/lib/auth";
import { getMyWallet, listMyTransactions } from "@/lib/wallet.functions";
import { ArrowDownCircle, ArrowUpCircle, Wallet as WalletIcon } from "lucide-react";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — Remote Sphere Group" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WalletPage,
});

type Tx = { id: string; type: string; amount_cents: number; description: string | null; created_at: string; status: string };

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function WalletPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const fetchWallet = useServerFn(getMyWallet);
  const fetchTxs = useServerFn(listMyTransactions);

  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<Tx[]>([]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", search: { redirect: "/wallet" } });
  }, [user, loading, navigate]);

  const refresh = async () => {
    try {
      const [w, t] = await Promise.all([fetchWallet(), fetchTxs()]);
      setBalance(w.balance_cents);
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
            <Link to="/shop" className="bg-background/10 hover:bg-background/20 px-6 py-3 rounded-full font-bold border border-primary-foreground/20">Shop now</Link>
          </div>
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

      <ShopFooter />
    </div>
  );
}
