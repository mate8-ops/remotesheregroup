import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { lookupOrderTracking } from "@/lib/purchase-requests.functions";
import { Package, MapPin, Truck, CheckCircle2, Clock, Search } from "lucide-react";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Track your order — Remote Sphere Group" },
      { name: "description", content: "Track the live shipping status and current location of your Remote Sphere Group order." },
    ],
  }),
  component: TrackPage,
});

const STATUS_META: Record<string, { label: string; Icon: typeof Package; tone: string }> = {
  pending:           { label: "Processing",          Icon: Package,       tone: "text-amber-500" },
  processing:        { label: "Processing",          Icon: Package,       tone: "text-amber-500" },
  shipped:           { label: "Shipped",             Icon: Truck,         tone: "text-blue-500" },
  in_transit:        { label: "In transit",          Icon: Truck,         tone: "text-blue-500" },
  out_for_delivery:  { label: "Out for delivery",    Icon: Truck,         tone: "text-orange-500" },
  delivered:         { label: "Delivered",           Icon: CheckCircle2,  tone: "text-emerald-600" },
  returned:          { label: "Returned",            Icon: Package,       tone: "text-destructive" },
};

function TrackPage() {
  const lookup = useServerFn(lookupOrderTracking);
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [order, setOrder] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setNotFound(false); setOrder(null);
    try {
      const r = await lookup({ data: { orderId: orderId.trim(), email: email.trim() } });
      if (!r.found) {
        setNotFound(true);
        toast.error("Invalid order ID", {
          description: "We couldn't find an order matching that ID and email. Double-check both and try again.",
        });
      } else {
        setOrder(r.order);
      }
    } catch (e: any) {
      const msg = e?.message ?? "Could not look up that order.";
      setErr(msg);
      toast.error("Invalid order ID", { description: msg });
    } finally { setBusy(false); }
  };

  const meta = order ? STATUS_META[order.tracking_status as string] ?? STATUS_META.pending : null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Track your order</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Enter your order ID and the email you used at checkout. Signed-in customers can also see live tracking on the{" "}
          <Link to="/orders" className="text-accent hover:underline">orders page</Link>.
        </p>

        <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-5 space-y-3 mb-8">
          <input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            required
            placeholder="Order ID (e.g. A1B2C3D4)"
            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="Email used at checkout"
            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border"
          />
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60"
          >
            <Search className="size-4" />
            {busy ? "Looking up…" : "Track order"}
          </button>
        </form>

        {notFound && (
          <div className="border border-dashed border-border rounded-2xl p-8 text-center bg-surface">
            <p className="text-sm">We couldn't find that order. Double-check the ID and email.</p>
          </div>
        )}

        {order && meta && (
          <article className="bg-surface border border-border rounded-2xl p-6 space-y-5">
            <header className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs text-muted-foreground font-mono">{order.id.slice(0, 8).toUpperCase()}</p>
                <p className="font-bold text-lg">{order.full_name}</p>
                <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
              </div>
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-background border border-border font-bold text-sm ${meta.tone}`}>
                <meta.Icon className="size-4" /> {meta.label}
              </div>
            </header>

            {order.tracking_location && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-accent/5 border border-accent/30">
                <MapPin className="size-5 text-accent shrink-0" />
                <div className="text-sm">
                  <p className="font-semibold">Current location</p>
                  <p className="text-muted-foreground">{order.tracking_location}</p>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              {order.tracking_carrier && (
                <div className="p-3 rounded-xl border border-border">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold">Carrier</p>
                  <p className="font-semibold">{order.tracking_carrier}</p>
                </div>
              )}
              {order.tracking_number && (
                <div className="p-3 rounded-xl border border-border">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold">Tracking number</p>
                  <p className="font-mono font-semibold break-all">{order.tracking_number}</p>
                </div>
              )}
            </div>

            {order.tracking_url && (
              <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border font-semibold text-sm hover:bg-muted">
                Open carrier website →
              </a>
            )}

            {Array.isArray(order.tracking_updates) && order.tracking_updates.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Shipment history</p>
                <ol className="relative border-l border-border ml-2 space-y-3">
                  {order.tracking_updates.map((u: any, i: number) => {
                    const m = STATUS_META[u.status] ?? STATUS_META.pending;
                    return (
                      <li key={i} className="pl-4 relative">
                        <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-accent" />
                        <p className="text-sm font-semibold">{m.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(u.at).toLocaleString()}{u.location ? ` · ${u.location}` : ""}
                        </p>
                        {u.note && <p className="text-xs mt-1">{u.note}</p>}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            <div className="pt-4 border-t border-border text-xs text-muted-foreground">
              <p><strong className="text-foreground">Items:</strong> {(order.items as any[]).map((it) => `${it.name} × ${it.qty}`).join(", ")}</p>
              <p className="mt-1"><strong className="text-foreground">Ship to:</strong> {order.address}</p>
            </div>
          </article>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
