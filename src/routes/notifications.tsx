import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import { listMyNotifications, markNotificationRead, markAllNotificationsRead } from "@/lib/notifications.functions";
import { Bell, Check } from "lucide-react";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [
    { title: "Notifications — Remote Sphere Group" },
    { name: "description", content: "View account and order updates from Remote Sphere Group." },
    { property: "og:title", content: "Notifications — Remote Sphere Group" },
    { property: "og:description", content: "Account and order notifications for Remote Sphere Group customers." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { redirect: "/notifications" } });
  },
  component: NotificationsPage,
});

type N = { id: string; title: string; body: string | null; type: string; link: string | null; read: boolean; created_at: string };

function NotificationsPage() {
  const fetchList = useServerFn(listMyNotifications);
  const markRead = useServerFn(markNotificationRead);
  const markAll = useServerFn(markAllNotificationsRead);
  const [items, setItems] = useState<N[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { const r = await fetchList(); setItems(r.items as N[]); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const onItem = async (n: N) => {
    if (!n.read) { try { await markRead({ data: { id: n.id } }); } catch {} }
    if (n.link) window.location.href = n.link;
    else load();
  };

  const onMarkAll = async () => { try { await markAll(); load(); } catch {} };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl md:text-4xl font-bold">Notifications</h1>
          {items.some((n) => !n.read) && (
            <button onClick={onMarkAll} className="text-sm font-semibold inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border hover:bg-muted">
              <Check className="size-4" /> Mark all read
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="border border-dashed border-border rounded-2xl p-16 text-center bg-surface">
            <Bell className="size-10 mx-auto mb-3 text-muted-foreground" />
            <p className="text-lg font-semibold mb-2">No notifications yet</p>
            <p className="text-sm text-muted-foreground">You'll get notified about orders, wallet activity, and account updates.</p>
            <Link to="/shop" search={{ cat: undefined }} className="inline-block mt-4 text-accent font-semibold hover:underline">Browse the shop →</Link>
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((n) => (
              <li
                key={n.id}
                onClick={() => onItem(n)}
                className={`cursor-pointer bg-surface border rounded-2xl p-4 transition hover:bg-muted/40 ${n.read ? "border-border" : "border-accent/40 bg-accent/5"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={`${n.read ? "" : "font-bold"} truncate`}>
                      {!n.read && <span className="inline-block size-2 rounded-full bg-accent mr-2 align-middle" />}
                      {n.title}
                    </p>
                    {n.body && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{n.body}</p>}
                    <p className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                  <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full shrink-0 ${n.type === "success" ? "bg-emerald-500/15 text-emerald-700" : n.type === "system" ? "bg-amber-500/15 text-amber-700" : "bg-accent/15 text-accent"}`}>{n.type}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
