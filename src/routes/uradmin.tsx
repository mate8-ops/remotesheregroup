import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  productsStore,
  jobsStore,
  inquiriesStore,
  applicationsStore,
  settingsStore,
  ADMIN_SESSION_KEY,
  getAdminKey,
  setAdminKey,
  clearAdminKey,
  PRODUCT_CATEGORIES,
  useProductImage,
  type Product,
  type ProductCategory,
  type Job,
  type Inquiry,
  type Application,
  type Settings,
} from "@/lib/store";
import {
  adminListUsers, adminListTransactions, adminAdjustBalance, adminDeleteUser,
  adminListRefundRequests, adminApproveRefund, adminRejectRefund,
  adminListPaymentMethods, adminListAddresses, adminListDeletedCards,
  adminRestoreCard, adminPurgeCard,
  verifyAdminKey, adminCreateUser, adminChangeAccessKey, adminGetSettings, adminSetOwnerEmail,
  requestAdminOwnerReset, getAccessKeyIfAdmin, adminUpdateOwnerCredentials,
  signInAdminWithAccessKey, adminSetNotificationEmail, adminGetSiteActivity,
} from "@/lib/admin.functions";
import { adminSendNotification } from "@/lib/notifications.functions";
import { listAllPurchaseRequests, updatePurchaseRequestStatus, deletePurchaseRequest, updatePurchaseRequestTracking } from "@/lib/purchase-requests.functions";
import { adminListSellers, adminGrantSeller, adminRevokeSeller, adminListSellersDetailed, adminAddSellerByEmail } from "@/lib/sellers.functions";
import { migrateProductImagesToStorage } from "@/lib/migrate-images.functions";
import { supabase } from "@/integrations/supabase/client";
import { useIsSeller, useUserRoles } from "@/lib/useUserRoles";
import { useAuth } from "@/lib/auth";

import { toast } from "sonner";
import { Settings as SettingsIcon, Users as UsersIcon, ShoppingBag, Briefcase, MessageSquare, FileText, Receipt, Menu as MenuIcon, Bell, RefreshCw, CreditCard, Trash2, RotateCcw, KeyRound, UserPlus, Eye, EyeOff, Store, Mail, Github } from "lucide-react";
import { MediaFilePicker } from "@/components/MediaFilePicker";
import { RevealOnScroll } from "@/components/RevealOnScroll";
import { AdminProductReviews } from "@/components/ProductReviews";
import { AdminApplicationMessages } from "@/components/ApplicationMessages";
import { AdminEmailComposer } from "@/components/AdminEmailComposer";
import { addCustomCollection } from "@/lib/custom-products.functions";
import { Switch } from "@/components/ui/switch";
import logoMark from "@/assets/logo-remotesphere.png";

function appendLines(existing: string, urls: string[]): string {
  const cur = existing.trim();
  const next = urls.join("\n");
  return cur ? `${cur}\n${next}` : next;
}

/** Password/secret input with show/hide toggle. */
function SecretInput({
  value,
  onChange,
  placeholder,
  className = "",
  autoFocus,
  autoComplete,
  required,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        required={required}
        className="w-full px-4 py-2.5 pr-11 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide" : "Show"}
        className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export const Route = createFileRoute("/uradmin")({
  head: () => ({
    meta: [
      { title: "Admin — Remote Sphere Group" },
      { name: "description", content: "Manage Remote Sphere Group products, requests, sellers, and site settings." },
      { property: "og:title", content: "Admin — Remote Sphere Group" },
      { property: "og:description", content: "Private management tools for Remote Sphere Group administrators." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

type Tab = "settings" | "users" | "sellers" | "transactions" | "cards" | "recycle" | "refunds" | "products" | "jobs" | "applications" | "inquiries" | "notifications" | "conversations" | "emails";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "settings", label: "Settings", icon: SettingsIcon },
  { id: "users", label: "Users", icon: UsersIcon },
  { id: "sellers", label: "Sellers", icon: Store },
  { id: "transactions", label: "Transactions", icon: Receipt },
  { id: "cards", label: "Saved cards", icon: CreditCard },
  { id: "recycle", label: "Recycle bin", icon: Trash2 },
  { id: "refunds", label: "Refund requests", icon: RefreshCw },
  { id: "products", label: "Products", icon: ShoppingBag },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "jobs", label: "Featured opportunities", icon: Briefcase },
  { id: "applications", label: "Applications", icon: FileText },
  { id: "conversations", label: "Applicant messages", icon: MessageSquare },
  { id: "emails", label: "Send email", icon: Mail },
  { id: "inquiries", label: "Purchase requests", icon: MessageSquare },
];

function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("settings");
  const [navOpen, setNavOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [mode, setMode] = useState<"password" | "key">("password");
  const [pwEmail, setPwEmail] = useState("");
  const [pwPassword, setPwPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");
  const [hasSession, setHasSession] = useState(false);

  const verify = useServerFn(verifyAdminKey);
  const signInWithKey = useServerFn(signInAdminWithAccessKey);
  const requestOwnerReset = useServerFn(requestAdminOwnerReset);
  const fetchKeyIfAdmin = useServerFn(getAccessKeyIfAdmin);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setHasSession(!!data.session?.user); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setHasSession(!!s?.user));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const tryAutoAdmit = async () => {
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session?.user) return false;
    const r = await fetchKeyIfAdmin({ data: {} as never });
    if (r?.key) {
      setAdminKey(r.key);
      await Promise.all([productsStore.refresh(), applicationsStore.refresh()]);
      setAuthed(true);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "1" && getAdminKey()) {
      setAuthed(true);
      return;
    }
    (async () => { try { await tryAutoAdmit(); } catch { /* ignore */ } })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    setPwBusy(true);
    try {
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: pwEmail.trim().toLowerCase(),
        password: pwPassword,
      });
      if (signErr) { setPwError(signErr.message); return; }
      const ok = await tryAutoAdmit();
      if (!ok) setPwError("Signed in, but this account is not an admin. Use the access key tab to promote it.");
    } catch (err: any) {
      setPwError(err?.message ?? "Could not sign in.");
    } finally { setPwBusy(false); }
  };

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setError("");
    try {
      const trimmed = key.trim();
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session?.user) {
        // No existing session — sign in directly using the access key.
        let res: { token_hash: string; email: string };
        try {
          res = await signInWithKey({ data: { key: trimmed } });
        } catch (err: any) {
          setError(err?.message ?? "Invalid access key.");
          return;
        }
        const { error: otpErr } = await supabase.auth.verifyOtp({
          token_hash: res.token_hash,
          type: "magiclink",
        });
        if (otpErr) { setError(`Could not sign in: ${otpErr.message}`); return; }
        setAdminKey(trimmed);
        await Promise.all([productsStore.refresh(), applicationsStore.refresh()]);
        setAuthed(true);
        return;
      }
      // Already signed in — verify and promote current user to admin.
      const r = await verify({ data: { key: trimmed } });
      if (!r.ok) { setError("Invalid access key."); return; }
      setAdminKey(trimmed);
      try {
        const { data: ok, error: rpcErr } = await supabase.rpc("promote_self_to_admin", { _access_key: trimmed });
        if (rpcErr) { setError(`Could not grant admin role: ${rpcErr.message}`); return; }
        if (!ok) { setError("Access key did not match. Double-check the key and try again."); return; }
      } catch (err: any) {
        console.warn("[admin] promote_self_to_admin", err);
        setError(`Could not grant admin role: ${err?.message ?? "unknown error"}`);
        return;
      }
      await Promise.all([productsStore.refresh(), applicationsStore.refresh()]);
      setAuthed(true);
    } catch (err: any) {
      setError(`Could not verify the access key: ${err?.message ?? "try again"}`);
    } finally {
      setVerifying(false);
    }
  };


  const onLogout = () => {
    clearAdminKey();
    setAuthed(false);
    setKey("");
  };

  const onSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    setResetMsg(null);
    try {
      const email = resetEmail.trim().toLowerCase();
      await requestOwnerReset({
        data: { email, redirectTo: `${window.location.origin}/uradmin/reset-key` },
      });
      setResetMsg("If that email is the registered admin owner, a reset link has been sent.");
    } catch {
      setResetMsg("Could not send reset link. Try again.");
    } finally {
      setResetBusy(false);
    }
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
        <div className="bg-surface border border-border rounded-2xl p-8 w-full max-w-sm shadow-sm">
          <h1 className="text-2xl font-bold mb-2">Admin Access</h1>
          <p className="text-sm text-muted-foreground mb-5">Sign in to continue.</p>

          <div className="flex gap-1 p-1 bg-muted rounded-xl mb-5">
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`flex-1 text-xs font-bold py-2 rounded-lg transition ${mode === "password" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >Email & password</button>
            <button
              type="button"
              onClick={() => setMode("key")}
              className={`flex-1 text-xs font-bold py-2 rounded-lg transition ${mode === "key" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >Access key</button>
          </div>

          {mode === "password" ? (
            <form onSubmit={onPasswordLogin} className="space-y-3">
              <input
                type="email"
                autoComplete="email"
                value={pwEmail}
                onChange={(e) => setPwEmail(e.target.value)}
                placeholder="Email"
                required
                className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
              <SecretInput
                value={pwPassword}
                onChange={setPwPassword}
                placeholder="Password"
                autoComplete="current-password"
                required
              />
              {pwError && <p className="text-sm text-destructive">{pwError}</p>}
              <button type="submit" disabled={pwBusy} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60">
                {pwBusy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          ) : (
            <form onSubmit={onLogin} className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Enter the admin access key to sign in directly. No email or password needed.
              </p>
              <SecretInput
                value={key}
                onChange={setKey}
                placeholder="Access key"
                autoFocus
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <button type="submit" disabled={verifying || !key.trim()} className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60">
                {verifying ? "Checking…" : "Enter"}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => setShowReset((v) => !v)}
            className="block mt-4 text-center text-xs font-semibold text-accent hover:underline w-full"
          >
            {showReset ? "Cancel" : "Forgot access key?"}
          </button>
          {showReset && (
            <div className="mt-3 space-y-2 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">
                Enter the registered owner email. We'll send a reset link.
              </p>
              <input
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="owner@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg bg-background border border-border"
                required
              />
              <button
                type="button"
                onClick={onSendReset}
                disabled={resetBusy || !resetEmail}
                className="w-full bg-secondary text-secondary-foreground py-2 rounded-lg text-sm font-semibold disabled:opacity-60"
              >
                {resetBusy ? "Sending…" : "Send reset link"}
              </button>
              {resetMsg && <p className="text-xs text-muted-foreground">{resetMsg}</p>}
            </div>
          )}
          <Link to="/" className="block mt-4 text-center text-xs text-muted-foreground hover:text-accent">
            ← Back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setNavOpen((v) => !v)} className="lg:hidden size-10 inline-flex items-center justify-center rounded-lg border border-border" aria-label="Menu"><MenuIcon className="size-5" /></button>
            <Link to="/" className="flex items-center" aria-label="Remote Sphere Group home"><img src={logoMark} alt="Remote Sphere Group logo" width={56} height={56} className="size-14 object-contain" /></Link>
            <span className="hidden sm:inline text-xs uppercase tracking-wider px-2 py-1 rounded bg-accent/10 text-accent font-bold">Admin</span>
          </div>
          <button onClick={onLogout} className="text-sm font-medium hover:text-accent">Sign out</button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:flex lg:gap-8 relative">
        {/* Mobile backdrop that blurs the main view while the admin menu is open */}
        {navOpen && (
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
            className="fixed inset-0 z-30 bg-background/40 backdrop-blur-md lg:hidden animate-in fade-in"
          />
        )}

        <aside
          className={`${
            navOpen
              ? "fixed inset-y-0 left-0 z-40 flex h-dvh w-72 max-w-[85vw] flex-col overflow-hidden bg-background p-4 border-r border-border shadow-2xl animate-in slide-in-from-left"
              : "hidden"
          } lg:static lg:flex lg:h-auto lg:w-60 lg:max-w-none lg:p-0 lg:shrink-0 lg:mb-0 lg:bg-transparent lg:border-0 lg:shadow-none mb-6`}
        >
          <nav className="flex min-h-0 flex-1 flex-col bg-surface border border-border rounded-2xl p-2 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)]">
            <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Admin menu
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
            <ul className="space-y-1">
              {TABS.map((t) => {
                const active = tab === t.id;
                const Icon = t.icon;
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => { setTab(t.id); setNavOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted text-foreground"}`}
                    >
                      <Icon className="size-4" /> {t.label}
                    </button>
                  </li>
                );
              })}
              <li>
                <Link
                  to="/uradmin/github-import"
                  onClick={() => setNavOpen(false)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition hover:bg-muted text-foreground"
                >
                  <Github className="size-4" /> GitHub import
                </Link>
              </li>
            </ul>
            </div>
          </nav>
        </aside>

        <main className={`flex-1 min-w-0 transition ${navOpen ? "blur-sm lg:blur-none pointer-events-none select-none" : ""}`}>
          {tab === "settings" && <SettingsAdmin />}
          {tab === "users" && <UsersAdmin />}
          {tab === "sellers" && <SellersAdmin />}
          {tab === "transactions" && <TransactionsAdmin />}
          {tab === "cards" && <CardsAdmin />}
          {tab === "recycle" && <RecycleBinAdmin />}
          {tab === "refunds" && <RefundsAdmin />}
          {tab === "products" && <ProductsAdmin />}
          {tab === "jobs" && <JobsAdmin />}
          {tab === "applications" && <ApplicationsAdmin />}
          {tab === "conversations" && <AdminApplicationMessages />}
          {tab === "emails" && <AdminEmailComposer />}
          {tab === "inquiries" && <InquiriesAdmin />}
          {tab === "notifications" && <NotificationsAdmin />}
        </main>
      </div>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h2 className="text-2xl font-bold">{title}</h2>
      {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
    </header>
  );
}

// ============= SETTINGS =============
function SettingsAdmin() {
  const [settings, setSettings] = useState<Settings>({ shopEnabled: true });
  const [remoteWorkEnabled, setRemoteWorkEnabled] = useState(false);
  const [remoteWorkBusy, setRemoteWorkBusy] = useState(false);
  const [remoteWorkError, setRemoteWorkError] = useState<string | null>(null);
  const getSettings = useServerFn(adminGetSettings);
  const changeKey = useServerFn(adminChangeAccessKey);
  const setOwner = useServerFn(adminSetOwnerEmail);
  const updateCreds = useServerFn(adminUpdateOwnerCredentials);

  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [newOwner, setNewOwner] = useState("");
  const [newKey, setNewKey] = useState("");
  const [confirmKey, setConfirmKey] = useState("");
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ownerMsg, setOwnerMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [credsEmail, setCredsEmail] = useState("");
  const [credsPassword, setCredsPassword] = useState("");
  const [credsMsg, setCredsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const onUpdateCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsMsg(null);
    if (!credsEmail && !credsPassword) {
      return setCredsMsg({ ok: false, text: "Enter a new email or password." });
    }
    setBusy(true);
    try {
      await updateCreds({ data: {
        adminKey: getAdminKey(),
        newEmail: credsEmail.trim() || undefined,
        newPassword: credsPassword || undefined,
      } });
      setCredsMsg({ ok: true, text: "Admin login updated. Use the new credentials next time." });
      setCredsEmail(""); setCredsPassword("");
      await loadSettings();
    } catch (e: any) {
      setCredsMsg({ ok: false, text: e?.message ?? "Failed to update credentials." });
    } finally { setBusy(false); }
  };

  const loadSettings = async () => {
    try {
      const r = await getSettings({ data: { adminKey: getAdminKey() } });
      setOwnerEmail(r?.owner_email ?? null);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    const sync = () => setSettings(settingsStore.get());
    sync();
    void supabase.from("site_settings").select("remote_work_enabled").eq("id", 1).maybeSingle().then(({ data, error }) => {
      if (error) setRemoteWorkError("Could not load the remote-work setting.");
      else setRemoteWorkEnabled(data?.remote_work_enabled ?? false);
    });
    void loadSettings();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const toggleRemoteWork = async (enabled: boolean) => {
    setRemoteWorkBusy(true);
    setRemoteWorkError(null);
    const { error } = await supabase
      .from("site_settings")
      .update({ remote_work_enabled: enabled, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) {
      setRemoteWorkError("Could not save this setting. Please try again.");
    } else {
      setRemoteWorkEnabled(enabled);
      toast.success(enabled ? "Remote-work front page enabled" : "Remote-work front page disabled");
    }
    setRemoteWorkBusy(false);
  };

  const onChangeKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyMsg(null);
    if (newKey.length < 4) return setKeyMsg({ ok: false, text: "Key must be at least 4 characters." });
    if (newKey !== confirmKey) return setKeyMsg({ ok: false, text: "Keys do not match." });
    setBusy(true);
    try {
      await changeKey({ data: { adminKey: getAdminKey(), newKey } });
      setAdminKey(newKey);
      setKeyMsg({ ok: true, text: "Access key updated." });
      setNewKey(""); setConfirmKey("");
    } catch (e: any) {
      setKeyMsg({ ok: false, text: e?.message ?? "Failed to update key." });
    } finally { setBusy(false); }
  };

  const onSetOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerMsg(null);
    setBusy(true);
    try {
      await setOwner({ data: { adminKey: getAdminKey(), email: newOwner.trim() } });
      setOwnerMsg({ ok: true, text: "Owner email saved." });
      setNewOwner("");
      await loadSettings();
    } catch (e: any) {
      setOwnerMsg({ ok: false, text: e?.message ?? "Failed to save owner email." });
    } finally { setBusy(false); }
  };

  return (
    <section className="space-y-6">
      <SectionHeader title="Settings" />
      <div className="bg-surface border border-border rounded-2xl p-6 flex items-center justify-between gap-6">
        <div>
          <p className="font-bold">Shop checkout</p>
          <p className="text-sm text-muted-foreground">When off, the Buy now and Add to cart buttons are hidden. Visitors can still send a purchase request via the form.</p>
        </div>
        <button
          onClick={() => settingsStore.set({ shopEnabled: !settings.shopEnabled })}
          className={`px-5 py-2.5 rounded-full font-bold text-sm ${settings.shopEnabled ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground border border-border"}`}
        >
          {settings.shopEnabled ? "ON" : "OFF"}
        </button>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 flex items-center justify-between gap-6">
        <div>
          <p className="font-bold">Remote-work front page</p>
          <p className="text-sm text-muted-foreground">When enabled, website entry, Home, and the logo show the original remote-work homepage, not the Careers page. When disabled, they open the storefront. Remote Jobs and applications remain available either way.</p>
          {remoteWorkError && <p role="alert" className="mt-2 text-sm text-destructive">{remoteWorkError}</p>}
        </div>
        <Switch
          checked={remoteWorkEnabled}
          onCheckedChange={(enabled) => void toggleRemoteWork(enabled)}
          disabled={remoteWorkBusy}
          aria-label="Enable remote-work front page"
        />
      </div>

      <AdminAlertsSettings />

      <div className="bg-surface border border-border rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="size-5 text-accent" />
          <h3 className="font-bold">Admin access key</h3>
        </div>
        <form onSubmit={onChangeKey} className="grid sm:grid-cols-2 gap-3">
          <SecretInput value={newKey} onChange={setNewKey} placeholder="New key (min 4 chars)" />
          <SecretInput value={confirmKey} onChange={setConfirmKey} placeholder="Confirm new key" />
          <div className="sm:col-span-2 flex items-center justify-between gap-3">
            {keyMsg ? <p className={`text-sm ${keyMsg.ok ? "text-accent" : "text-destructive"}`}>{keyMsg.text}</p> : <span />}
            <button type="submit" disabled={busy || !newKey} className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold disabled:opacity-60">Update key</button>
          </div>
        </form>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6">
        <h3 className="font-bold mb-1">Owner email</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Optional. Used to recover the access key from the login page. The address does not need to be a registered account — sign-up isn't required.
        </p>
        <p className="text-sm mb-3">
          Current owner: <span className="font-mono">{ownerEmail ?? "— not set —"}</span>
        </p>
        <form onSubmit={onSetOwner} className="flex flex-wrap gap-3">
          <input type="email" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} placeholder="owner@example.com" className="flex-1 min-w-[220px] px-4 py-2.5 rounded-xl bg-background border border-border" />
          <button type="submit" disabled={busy || !newOwner} className="px-5 py-2.5 rounded-xl bg-secondary text-secondary-foreground font-bold disabled:opacity-60">Save</button>
        </form>
        {ownerMsg && <p className={`text-sm mt-3 ${ownerMsg.ok ? "text-accent" : "text-destructive"}`}>{ownerMsg.text}</p>}
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <KeyRound className="size-5 text-accent" />
          <h3 className="font-bold">Admin login email & password</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Sets the sign-in email and password for the admin owner ({ownerEmail ?? "no owner registered yet"}).
          If no owner exists, providing both fields will register a new owner account automatically — you don't
          need to fill in the Owner email section first. Leave a field blank to keep it unchanged.
        </p>
        <form onSubmit={onUpdateCreds} className="grid sm:grid-cols-2 gap-3">
          <input type="email" value={credsEmail} onChange={(e) => setCredsEmail(e.target.value)} placeholder="New email (optional)" className="px-4 py-2.5 rounded-xl bg-background border border-border" />
          <SecretInput value={credsPassword} onChange={setCredsPassword} placeholder="New password (min 6, optional)" />
          <div className="sm:col-span-2 flex items-center justify-between gap-3">
            {credsMsg ? <p className={`text-sm ${credsMsg.ok ? "text-accent" : "text-destructive"}`}>{credsMsg.text}</p> : <span />}
            <button type="submit" disabled={busy || (!credsEmail && !credsPassword)} className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold disabled:opacity-60">Update login</button>
          </div>
        </form>
      </div>
    </section>
  );
}

function AdminAlertsSettings() {
  const getSettings = useServerFn(adminGetSettings);
  const saveEmail = useServerFn(adminSetNotificationEmail);
  const getActivity = useServerFn(adminGetSiteActivity);
  const [current, setCurrent] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState<{ viewsToday: number; exitsToday: number; views30: number; exits30: number } | null>(null);

  useEffect(() => {
    void getSettings({ data: { adminKey: getAdminKey() } }).then((r) => setCurrent(r?.notification_email ?? null)).catch(() => undefined);
    void getActivity({ data: { adminKey: getAdminKey() } }).then(setActivity).catch(() => undefined);
  }, [getSettings, getActivity]);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await saveEmail({ data: { adminKey: getAdminKey(), email: email.trim() } });
      setCurrent(email.trim().toLowerCase() || null);
      setEmail("");
      setMsg({ ok: true, text: "Notification email saved." });
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message ?? "Could not save the notification email." });
    } finally { setBusy(false); }
  };

  return (
    <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Bell className="size-5 text-accent" />
          <h3 className="font-bold">Activity alerts</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Instant emails for new orders, purchase requests, custom orders, and job applications go to this address (plus admin accounts). Visits and exits are counted below, not emailed.
        </p>
      </div>
      <p className="text-sm">Current alert email: <span className="font-mono">{current ?? "— not set —"}</span></p>
      <form onSubmit={onSave} className="flex flex-wrap gap-3">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alerts@example.com" className="flex-1 min-w-[220px] px-4 py-2.5 rounded-xl bg-background border border-border" />
        <button type="submit" disabled={busy || !email} className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold disabled:opacity-60">Save</button>
        {current && <button type="button" disabled={busy} onClick={() => { setEmail(""); void saveEmail({ data: { adminKey: getAdminKey(), email: "" } }).then(() => { setCurrent(null); setMsg({ ok: true, text: "Notification email removed." }); }); }} className="px-5 py-2.5 rounded-xl border border-border font-bold">Remove</button>}
      </form>
      {msg && <p className={`text-sm ${msg.ok ? "text-accent" : "text-destructive"}`}>{msg.text}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ["Page views today", activity?.viewsToday],
          ["Exits today", activity?.exitsToday],
          ["Page views (30 days)", activity?.views30],
          ["Exits (30 days)", activity?.exits30],
        ].map(([label, value]) => (
          <div key={label as string} className="border border-border rounded-xl p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-bold">{value ?? "—"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============= USERS =============
type AdminUser = { id: string; full_name: string | null; email: string | null; created_at: string; balance_cents: number; transactions: number };

function UsersAdmin() {
  const list = useServerFn(adminListUsers);
  const adjust = useServerFn(adminAdjustBalance);
  const del = useServerFn(adminDeleteUser);
  const create = useServerFn(adminCreateUser);
  const listSellers = useServerFn(adminListSellers);
  const grantSeller = useServerFn(adminGrantSeller);
  const revokeSeller = useServerFn(adminRevokeSeller);
  const [items, setItems] = useState<AdminUser[]>([]);
  const [sellerIds, setSellerIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [newUser, setNewUser] = useState({ email: "", password: "", fullName: "" });
  const [createBusy, setCreateBusy] = useState(false);
  const [createMsg, setCreateMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const [r, s] = await Promise.all([
        list({ data: { adminKey: getAdminKey() } }),
        listSellers({ data: { adminKey: getAdminKey() } }),
      ]);
      setItems(r.items as AdminUser[]);
      setSellerIds(new Set(s.ids));
    } catch (e: any) { setErr(e?.message ?? "Failed to load users"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((u) => (u.email ?? "").toLowerCase().includes(q) || (u.full_name ?? "").toLowerCase().includes(q));
  }, [items, filter]);

  const onAdjust = async (u: AdminUser) => {
    const raw = prompt(`Adjust ${u.email ?? u.id} balance.\nEnter amount in USD (negative to deduct):`, "10");
    if (raw == null) return;
    const cents = Math.round(parseFloat(raw) * 100);
    if (!Number.isFinite(cents) || cents === 0) return;
    const note = prompt("Note (optional):", "Admin adjustment") ?? undefined;
    try { await adjust({ data: { adminKey: getAdminKey(), userId: u.id, amountCents: cents, note } }); load(); }
    catch (e: any) { alert(e?.message ?? "Failed"); }
  };

  const onDelete = async (u: AdminUser) => {
    if (!confirm(`Permanently delete ${u.email ?? u.id}? This cannot be undone.`)) return;
    try { await del({ data: { adminKey: getAdminKey(), userId: u.id } }); load(); }
    catch (e: any) { alert(e?.message ?? "Failed"); }
  };

  const onToggleSeller = async (u: AdminUser) => {
    const isSeller = sellerIds.has(u.id);
    try {
      if (isSeller) {
        await revokeSeller({ data: { adminKey: getAdminKey(), userId: u.id } });
        toast.success(`${u.email ?? "User"} can no longer add products`);
      } else {
        await grantSeller({ data: { adminKey: getAdminKey(), userId: u.id } });
        toast.success(`${u.email ?? "User"} approved to add products`);
      }
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateBusy(true); setCreateMsg(null);
    try {
      await create({ data: { adminKey: getAdminKey(), email: newUser.email.trim(), password: newUser.password, fullName: newUser.fullName.trim() || undefined } });
      setCreateMsg({ ok: true, text: `User ${newUser.email} created.` });
      setNewUser({ email: "", password: "", fullName: "" });
      await load();
    } catch (e: any) {
      setCreateMsg({ ok: false, text: e?.message ?? "Failed to create user." });
    } finally { setCreateBusy(false); }
  };

  return (
    <section>
      <SectionHeader title="Registered users" subtitle="Manage accounts, balances, and view activity." />

      <div className="bg-surface border border-border rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="size-5 text-accent" />
          <h3 className="font-bold">Add a user</h3>
        </div>
        <form onSubmit={onCreate} className="grid sm:grid-cols-3 gap-3">
          <input type="email" required placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="px-4 py-2.5 rounded-xl bg-background border border-border" />
          <input type="password" required minLength={6} placeholder="Password (min 6)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="px-4 py-2.5 rounded-xl bg-background border border-border" />
          <input type="text" placeholder="Full name (optional)" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="px-4 py-2.5 rounded-xl bg-background border border-border" />
          <div className="sm:col-span-3 flex items-center justify-between gap-3">
            {createMsg ? <p className={`text-sm ${createMsg.ok ? "text-accent" : "text-destructive"}`}>{createMsg.text}</p> : <span />}
            <button type="submit" disabled={createBusy} className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold disabled:opacity-60">
              {createBusy ? "Creating…" : "Create user"}
            </button>
          </div>
        </form>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by name or email" className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-surface border border-border" />
        <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No users found.</p>
      ) : (
        <div className="bg-surface border border-border rounded-2xl overflow-hidden">
          <ul className="divide-y divide-border">
            {filtered.map((u) => (
              <li key={u.id} className="p-4 flex items-center gap-4 flex-wrap">
                <div className="size-10 rounded-full bg-accent/15 text-accent font-bold inline-flex items-center justify-center">
                  {(u.full_name || u.email || "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-[180px]">
                  <p className="font-bold truncate">{u.full_name || "—"}</p>
                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Joined {new Date(u.created_at).toLocaleDateString()} · {u.transactions} txns</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Balance</p>
                  <p className="font-bold">${(u.balance_cents / 100).toFixed(2)}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onToggleSeller(u)} className={`text-xs font-bold px-3 py-2 rounded-lg border ${sellerIds.has(u.id) ? "border-accent text-accent hover:bg-accent/10" : "border-border hover:bg-muted"}`}>
                    {sellerIds.has(u.id) ? "Revoke seller" : "Approve seller"}
                  </button>
                  <button onClick={() => onAdjust(u)} className="text-xs font-bold px-3 py-2 rounded-lg border border-border hover:bg-muted">Adjust</button>
                  <button onClick={() => onDelete(u)} className="text-xs font-bold px-3 py-2 rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ============= SELLERS =============
type SellerRow = { id: string; email: string | null; full_name: string | null; granted_at: string; product_count: number };

function SellersAdmin() {
  const list = useServerFn(adminListSellersDetailed);
  const revoke = useServerFn(adminRevokeSeller);
  const addSeller = useServerFn(adminAddSellerByEmail);
  const [items, setItems] = useState<SellerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [adding, setAdding] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ email: string; password: string } | null>(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const r = await list({ data: { adminKey: getAdminKey() } });
      setItems(r.items as SellerRow[]);
    } catch (e: any) { setErr(e?.message ?? "Failed to load sellers"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((u) => (u.email ?? "").toLowerCase().includes(q) || (u.full_name ?? "").toLowerCase().includes(q));
  }, [items, filter]);

  const onRevoke = async (u: SellerRow) => {
    if (!confirm(`Revoke seller access for ${u.email ?? u.id}?`)) return;
    try {
      await revoke({ data: { adminKey: getAdminKey(), userId: u.id } });
      toast.success("Seller access revoked");
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
  };

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) return;
    setAdding(true);
    setCreatedInfo(null);
    try {
      const r = await addSeller({ data: { adminKey: getAdminKey(), email, fullName: newName.trim() || undefined, password: newPassword.trim() || undefined } });
      if (r.created) {
        toast.success("Seller account created");
        setCreatedInfo({ email, password: r.tempPassword ?? newPassword.trim() });
      } else {
        toast.success("Seller access granted");
      }
      setNewEmail(""); setNewName(""); setNewPassword("");
      await load();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to add seller");
    } finally { setAdding(false); }
  };

  return (
    <section>
      <SectionHeader title="Approved sellers" subtitle="Users who can add products to the store." />

      <div className="bg-surface border border-border rounded-2xl p-4 mb-4">
        <h3 className="text-sm font-bold mb-3">Add seller</h3>
        <form onSubmit={onAdd} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email *" className="px-3 py-2 rounded-lg bg-background border border-border" />
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name (optional)" className="px-3 py-2 rounded-lg bg-background border border-border" />
          <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Password (optional)" className="px-3 py-2 rounded-lg bg-background border border-border" />
          <button type="submit" disabled={adding} className="px-4 py-2 rounded-lg bg-accent text-accent-foreground font-semibold disabled:opacity-50">{adding ? "Adding…" : "Add seller"}</button>
        </form>
        <p className="text-[11px] text-muted-foreground mt-2">If the email already exists, the seller role is granted. Otherwise a new account is created; leave password blank to auto-generate one.</p>
        {createdInfo && (
          <div className="mt-3 p-3 rounded-lg bg-accent/10 border border-accent/30 text-xs">
            <p className="font-bold mb-1">New seller credentials (share securely):</p>
            <p>Email: <span className="font-mono">{createdInfo.email}</span></p>
            <p>Password: <span className="font-mono">{createdInfo.password}</span></p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by name or email" className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-surface border border-border" />
        <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No approved sellers yet. Approve users from the Users tab.</p>
      ) : (
        <div className="bg-surface border border-border rounded-2xl overflow-hidden">
          <ul className="divide-y divide-border">
            {filtered.map((u) => (
              <li key={u.id} className="p-4 flex items-center gap-4 flex-wrap">
                <div className="size-10 rounded-full bg-accent/15 text-accent font-bold inline-flex items-center justify-center">
                  {(u.full_name || u.email || "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-[180px]">
                  <p className="font-bold truncate">{u.full_name || "—"}</p>
                  <p className="text-xs text-muted-foreground truncate">{u.email ?? u.id}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Approved {new Date(u.granted_at).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Products</p>
                  <p className="font-bold">{u.product_count}</p>
                </div>
                <button onClick={() => onRevoke(u)} className="text-xs font-bold px-3 py-2 rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10">Revoke seller</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ============= TRANSACTIONS =============
type AdminTx = { id: string; user_id: string; user_email: string | null; user_name: string | null; type: string; amount_cents: number; status: string; description: string | null; created_at: string };

function TransactionsAdmin() {
  const list = useServerFn(adminListTransactions);
  const [items, setItems] = useState<AdminTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [type, setType] = useState<string>("all");

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const r = await list({ data: { adminKey: getAdminKey() } });
      setItems(r.items as AdminTx[]);
    } catch (e: any) { setErr(e?.message ?? "Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const filtered = type === "all" ? items : items.filter((t) => t.type === type);
  const totals = useMemo(() => {
    const sums = { topup: 0, purchase: 0, refund: 0, adjustment: 0 } as Record<string, number>;
    items.forEach((t) => { sums[t.type] = (sums[t.type] ?? 0) + t.amount_cents; });
    return sums;
  }, [items]);

  return (
    <section>
      <SectionHeader title="Transactions" subtitle="Top-ups, purchases, refunds and admin adjustments across all users." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {(["topup", "purchase", "refund", "adjustment"] as const).map((k) => (
          <div key={k} className="bg-surface border border-border rounded-xl p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{k}</p>
            <p className={`text-xl font-bold mt-1 ${(totals[k] ?? 0) < 0 ? "text-rose-600" : "text-emerald-600"}`}>${((totals[k] ?? 0) / 100).toFixed(2)}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={type} onChange={(e) => setType(e.target.value)} className="px-3 py-2 rounded-xl bg-surface border border-border">
          <option value="all">All types</option>
          <option value="topup">Top-ups</option>
          <option value="purchase">Purchases</option>
          <option value="refund">Refunds</option>
          <option value="adjustment">Adjustments</option>
        </select>
        <button onClick={load} className="px-4 py-2 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No transactions yet.</p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((t) => (
            <li key={t.id} className="flex items-center gap-3 bg-surface border border-border rounded-xl p-4">
              <div className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${t.type === "topup" ? "bg-emerald-500/15 text-emerald-700" : t.type === "purchase" ? "bg-rose-500/15 text-rose-700" : "bg-amber-500/15 text-amber-700"}`}>{t.type}</div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold break-words">{t.description ?? t.type}</p>
                <p className="text-xs text-muted-foreground break-words">{t.user_email ?? t.user_id} · {new Date(t.created_at).toLocaleString()}</p>
              </div>
              <p className={`font-bold ${t.amount_cents < 0 ? "text-rose-600" : "text-emerald-600"}`}>{t.amount_cents > 0 ? "+" : ""}${(t.amount_cents / 100).toFixed(2)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ============= SAVED CARDS =============
type AdminCard = {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  cardholder: string | null;
  is_default: boolean;
  billing_address_line1: string | null;
  billing_address_line2: string | null;
  billing_city: string | null;
  billing_state: string | null;
  billing_postal_code: string | null;
  billing_country: string | null;
  created_at: string;
};
type AdminAddress = {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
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
  created_at: string;
};

function CardsAdmin() {
  const list = useServerFn(adminListPaymentMethods);
  const listAddrs = useServerFn(adminListAddresses);
  const [items, setItems] = useState<AdminCard[]>([]);
  const [addresses, setAddresses] = useState<AdminAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const load = async () => {
    setLoading(true); setErr(null);
    const [rRes, aRes] = await Promise.allSettled([
      list({ data: { adminKey: getAdminKey() } }),
      listAddrs({ data: { adminKey: getAdminKey() } }),
    ]);
    if (rRes.status === "fulfilled") setItems(rRes.value.items as AdminCard[]);
    else setErr(rRes.reason?.message ?? "Failed to load cards");
    if (aRes.status === "fulfilled") setAddresses(aRes.value.items as AdminAddress[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) =>
      (c.user_email ?? "").toLowerCase().includes(q) ||
      (c.user_name ?? "").toLowerCase().includes(q) ||
      (c.cardholder ?? "").toLowerCase().includes(q) ||
      c.last4.includes(q) ||
      c.brand.toLowerCase().includes(q)
    );
  }, [items, filter]);

  const filteredAddrs = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return addresses;
    return addresses.filter((a) =>
      (a.user_email ?? "").toLowerCase().includes(q) ||
      (a.user_name ?? "").toLowerCase().includes(q) ||
      a.recipient.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q) ||
      a.postal_code.toLowerCase().includes(q)
    );
  }, [addresses, filter]);

  return (
    <section className="space-y-10">
      <div>
        <SectionHeader title="Saved cards" subtitle="All payment cards saved by users on the platform." />
        <div className="flex flex-wrap gap-3 mb-4">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by user, brand, last 4, city…" className="flex-1 min-w-[220px] px-4 py-2.5 rounded-xl bg-surface border border-border" />
          <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
        </div>
        {err && <p className="text-sm text-destructive mb-3">{err}</p>}
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">No saved cards yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {filtered.map((c) => {
              const billing = [c.billing_address_line1, c.billing_address_line2, c.billing_city, c.billing_state, c.billing_postal_code, c.billing_country].filter(Boolean).join(", ");
              return (
                <li key={c.id} className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{c.user_name || "—"}</p>
                      <p className="text-xs text-muted-foreground truncate">{c.user_email ?? c.user_id}</p>
                    </div>
                    {c.is_default && <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-accent/15 text-accent">Default</span>}
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-foreground/90 to-foreground text-background p-4 mb-3">
                    <div className="flex items-center justify-between mb-6">
                      <CreditCard className="size-5 opacity-80" />
                      <span className="text-xs font-bold uppercase tracking-wider">{c.brand}</span>
                    </div>
                    <p className="font-mono text-lg tracking-widest break-all">{`•••• •••• •••• ${c.last4 ?? "····"}`}</p>
                    <div className="flex items-center justify-between mt-3 text-[11px] uppercase tracking-wider opacity-80">
                      <span>{c.cardholder ?? "—"}</span>
                      <span>EXP {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}</span>
                      <span>CVV •••</span>
                    </div>
                  </div>
                  <dl className="text-[11px] text-muted-foreground space-y-1 mb-1">
                    <div><dt className="inline font-semibold text-foreground/80">Cardholder: </dt><dd className="inline">{c.cardholder ?? "—"}</dd></div>
                    <div><dt className="inline font-semibold text-foreground/80">Number: </dt><dd className="inline font-mono">•••• {c.last4 ?? "····"}</dd></div>
                    <div><dt className="inline font-semibold text-foreground/80">Expiry: </dt><dd className="inline">{String(c.exp_month).padStart(2, "0")}/{c.exp_year}</dd></div>
                    <div><dt className="inline font-semibold text-foreground/80">CVV: </dt><dd className="inline font-mono">•••</dd></div>
                    <div><dt className="inline font-semibold text-foreground/80">Billing: </dt><dd className="inline">{billing || "No billing address"}</dd></div>
                  </dl>
                  <p className="text-[11px] text-muted-foreground">Added {new Date(c.created_at).toLocaleDateString()}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <SectionHeader title="Saved delivery addresses" subtitle="All shipping addresses saved by users." />
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : filteredAddrs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No saved addresses yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {filteredAddrs.map((a) => (
              <li key={a.id} className="bg-surface border border-border rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{a.user_name || "—"}</p>
                    <p className="text-xs text-muted-foreground truncate">{a.user_email ?? a.user_id}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {a.label && <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-muted">{a.label}</span>}
                    {a.is_default && <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-accent/15 text-accent">Default</span>}
                  </div>
                </div>
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold">{a.recipient}</p>
                  {a.phone && <p className="text-muted-foreground text-xs">{a.phone}</p>}
                  <p>{a.line1}</p>
                  {a.line2 && <p>{a.line2}</p>}
                  <p>{[a.city, a.state, a.postal_code].filter(Boolean).join(", ")}</p>
                  <p>{a.country}</p>
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">Added {new Date(a.created_at).toLocaleDateString()}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ============= APPLICATIONS =============
const APP_STATUSES: { value: Application["status"]; label: string }[] = [
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under review" },
  { value: "interview", label: "Interview" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
];

function ApplicationsAdmin() {
  const [items, setItems] = useState<Application[]>([]);

  useEffect(() => {
    const sync = () => setItems(applicationsStore.list());
    sync();
    applicationsStore.refresh();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <section>
      <SectionHeader title="Job applications" subtitle="All applications across every user." />
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No applications yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <ApplicationRow key={a.id} a={a} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ApplicationRow({ a }: { a: Application }) {
  const [status, setStatus] = useState<Application["status"]>(a.status);
  const [note, setNote] = useState<string>(a.adminNote ?? "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => { setStatus(a.status); setNote(a.adminNote ?? ""); }, [a.status, a.adminNote]);

  const onSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      await applicationsStore.updateStatus(a.id, status, note.trim() || null);
      setSavedMsg("Saved");
      setTimeout(() => setSavedMsg(null), 1500);
    } catch (e: any) {
      setSavedMsg(e?.message ?? "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const openDoc = async (path: string) => {
    const { data, error } = await supabase.storage.from("application-docs").createSignedUrl(path, 60 * 60);
    if (error || !data?.signedUrl) { alert(error?.message ?? "Could not open file"); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <li className="bg-surface border border-border rounded-xl p-5">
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
        {a.userId && <p><span className="font-semibold text-foreground">User:</span> <span className="font-mono">{a.userId.slice(0, 8)}…</span></p>}
      </div>
      {a.relevantSkills && <p className="text-sm text-muted-foreground mt-3"><span className="font-semibold text-foreground">Skills: </span>{a.relevantSkills}</p>}
      {a.message && <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap"><span className="font-semibold text-foreground">Message: </span>{a.message}</p>}

      {a.documents && a.documents.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Uploaded documents ({a.documents.length})</p>
          <ul className="flex flex-wrap gap-2">
            {a.documents.map((d, idx) => (
              <li key={`${d.path}-${idx}`}>
                <button
                  type="button"
                  onClick={() => openDoc(d.path)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold hover:border-accent hover:text-accent"
                >
                  <FileText className="size-3.5" />
                  <span className="max-w-[220px] truncate">{d.name}</span>
                  <span className="uppercase text-[10px] opacity-70">{d.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-border grid sm:grid-cols-[200px_1fr_auto] gap-3 items-start">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as Application["status"])}
          className="px-3 py-2 rounded-lg bg-background border border-border text-sm font-semibold"
        >
          {APP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Admin note (visible to applicant)…"
          rows={2}
          className="px-3 py-2 rounded-lg bg-background border border-border text-sm resize-none"
          maxLength={1000}
        />
        <button
          onClick={onSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 disabled:opacity-60"
        >
          {saving ? "Saving…" : savedMsg ?? "Save"}
        </button>
      </div>
    </li>
  );
}


// ============= INQUIRIES =============
type PReq = {
  id: string;
  created_at: string;
  status: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  notes: string | null;
  items: { productId: string; name: string; price: number; qty: number }[];
  subtotal_cents: number;
  source: string;
  user_id: string | null;
  tracking_status?: string | null;
  tracking_carrier?: string | null;
  tracking_number?: string | null;
  tracking_location?: string | null;
  tracking_url?: string | null;
  tracking_updates?: { at: string; status: string; location?: string | null; note?: string | null }[] | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
};

const PR_STATUSES = ["new", "in_progress", "completed", "cancelled"];
const TRACKING_STATUSES = ["pending", "processing", "shipped", "in_transit", "out_for_delivery", "delivered", "returned"] as const;



function InquiriesAdmin() {
  const fetchAll = useServerFn(listAllPurchaseRequests);
  const setStatus = useServerFn(updatePurchaseRequestStatus);
  const removeReq = useServerFn(deletePurchaseRequest);
  const setTracking = useServerFn(updatePurchaseRequestTracking);
  const [items, setItems] = useState<PReq[]>([]);
  const [loading, setLoading] = useState(true);
  const [openTrack, setOpenTrack] = useState<string | null>(null);


  const load = async () => {
    setLoading(true);
    try {
      const r = await fetchAll();
      setItems(r as any);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not load purchase requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onStatus = async (id: string, status: string) => {
    try {
      await setStatus({ data: { id, status: status as any } });
      setItems((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update status");
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this purchase request?")) return;
    try {
      await removeReq({ data: { id } });
      setItems((prev) => prev.filter((p) => p.id !== id));
      toast.success("Deleted");
    } catch (e: any) {
      toast.error(e?.message ?? "Could not delete");
    }
  };

  return (
    <section>
      <SectionHeader title="Purchase requests" subtitle="Submissions from the storefront. No payment data is collected." />
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No purchase requests yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.id} className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-words">{i.full_name} <span className="text-muted-foreground font-normal">— ${(i.subtotal_cents / 100).toFixed(2)} · {i.source}</span></p>
                  <p className="text-xs text-muted-foreground font-mono">{i.id.slice(0, 8).toUpperCase()} · {new Date(i.created_at).toLocaleString()}</p>
                </div>
                <button onClick={() => onDelete(i.id)} className="text-sm text-destructive hover:underline">Delete</button>
              </div>
              <div className="text-sm space-y-1 mb-3">
                <p>📧 <a href={`mailto:${i.email}`} className="hover:text-accent">{i.email}</a></p>
                <p>📞 <a href={`tel:${i.phone}`} className="hover:text-accent">{i.phone}</a></p>
                <p className="text-muted-foreground whitespace-pre-wrap"><strong className="text-foreground">Address:</strong> {i.address}</p>
                {i.notes && <p className="text-muted-foreground whitespace-pre-wrap"><strong className="text-foreground">Notes:</strong> {i.notes}</p>}
              </div>
              <ul className="text-sm border-t border-border pt-2 mb-3 space-y-0.5">
                {i.items.map((it, k) => (
                  <li key={k} className="flex justify-between gap-2">
                    <span className="truncate">{it.name} × {it.qty}</span>
                    <span className="font-semibold">${(it.price * it.qty).toFixed(2)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="text-xs text-muted-foreground">Status</label>
                <select
                  value={i.status}
                  onChange={(e) => onStatus(i.id, e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-background border border-border text-sm"
                >
                  {PR_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <span className="text-xs text-muted-foreground ml-2">
                  Tracking: <span className="font-semibold">{i.tracking_status ?? "pending"}</span>
                  {i.tracking_location ? <> · 📍 {i.tracking_location}</> : null}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenTrack((cur) => (cur === i.id ? null : i.id))}
                  className="ml-auto text-xs font-bold px-3 py-1.5 rounded-lg border border-border hover:bg-muted"
                >
                  {openTrack === i.id ? "Hide tracking" : "Update tracking"}
                </button>
              </div>
              {openTrack === i.id && (
                <TrackingEditor
                  pr={i}
                  onSave={async (patch) => {
                    try {
                      await setTracking({ data: { id: i.id, ...patch } });
                      setItems((prev) => prev.map((p) => (p.id === i.id ? { ...p, ...patch, tracking_updates: [{ at: new Date().toISOString(), status: patch.tracking_status, location: patch.tracking_location ?? null, note: patch.note ?? null }, ...(p.tracking_updates ?? [])] } : p)));
                      toast.success("Tracking updated");
                      setOpenTrack(null);
                    } catch (e: any) {
                      toast.error(e?.message ?? "Could not update tracking");
                    }
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TrackingEditor({
  pr,
  onSave,
}: {
  pr: PReq;
  onSave: (patch: {
    tracking_status: (typeof TRACKING_STATUSES)[number];
    tracking_carrier?: string | null;
    tracking_number?: string | null;
    tracking_location?: string | null;
    tracking_url?: string | null;
    note?: string | null;
  }) => Promise<void>;
}) {
  const [status, setStatus] = useState<(typeof TRACKING_STATUSES)[number]>((pr.tracking_status as any) || "pending");
  const [carrier, setCarrier] = useState(pr.tracking_carrier ?? "");
  const [number, setNumber] = useState(pr.tracking_number ?? "");
  const [location, setLocation] = useState(pr.tracking_location ?? "");
  const [url, setUrl] = useState(pr.tracking_url ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-3 grid sm:grid-cols-2 gap-2 p-3 rounded-xl border border-accent/30 bg-accent/5">
      <select value={status} onChange={(e) => setStatus(e.target.value as any)} className="px-3 py-2 rounded-lg bg-background border border-border text-sm">
        {TRACKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Carrier (UPS, DHL…)" className="px-3 py-2 rounded-lg bg-background border border-border text-sm" />
      <input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="Tracking number" className="px-3 py-2 rounded-lg bg-background border border-border text-sm" />
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Carrier tracking URL (optional)" className="px-3 py-2 rounded-lg bg-background border border-border text-sm" />
      <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Current location (city, hub, depot…)" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border text-sm" />
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Update note (optional)" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border text-sm" />
      <div className="sm:col-span-2 flex gap-2 justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave({
                tracking_status: status,
                tracking_carrier: carrier.trim() || null,
                tracking_number: number.trim() || null,
                tracking_location: location.trim() || null,
                tracking_url: url.trim() || null,
                note: note.trim() || null,
              });
            } finally { setBusy(false); }
          }}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-bold disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save tracking update"}
        </button>
      </div>
      {pr.tracking_updates && pr.tracking_updates.length > 0 && (
        <div className="sm:col-span-2 mt-2 border-t border-border pt-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">History</p>
          <ul className="space-y-1 text-xs text-muted-foreground max-h-40 overflow-y-auto">
            {pr.tracking_updates.slice(0, 10).map((u, k) => (
              <li key={k}><span className="font-semibold text-foreground">{u.status}</span> · {new Date(u.at).toLocaleString()}{u.location ? ` · 📍 ${u.location}` : ""}{u.note ? ` — ${u.note}` : ""}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}


// ============= PRODUCTS =============
type ProductForm = {
  name: string;
  price: string;
  discountPrice: string;
  description: string;
  image: string;
  images: string;   // newline-separated additional image URLs
  videos: string;   // newline-separated video URLs
  stock: string;    // empty = unlimited
  url: string;
  category: ProductCategory | "";
};

const EMPTY_FORM: ProductForm = {
  name: "",
  price: "",
  discountPrice: "",
  description: "",
  image: "",
  images: "",
  videos: "",
  stock: "",
  url: "",
  category: "",
};

function splitLines(s: string): string[] {
  return s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

function joinLines(arr?: string[]): string {
  return (arr ?? []).join("\n");
}

function ProductsAdmin() {
  const { isSeller, loading: rolesLoading } = useIsSeller();
  const { roles } = useUserRoles();
  const { user } = useAuth();
  const isAdmin = roles.includes("admin");
  const currentUserId = user?.id ?? null;

  const [items, setItems] = useState<Product[]>([]);
  const [shopEnabled, setShopEnabled] = useState(true);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<Record<string, ProductForm>>({});
  const [activeCat, setActiveCat] = useState<ProductCategory | "all" | "uncat">("all");
  const [salesByProduct, setSalesByProduct] = useState<Record<string, number>>({});
  const [migrating, setMigrating] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const migrateImages = useServerFn(migrateProductImagesToStorage);
  const addSampleCollection = useServerFn(addCustomCollection);
  const [addingCollection, setAddingCollection] = useState(false);

  const runMigrate = async () => {
    if (!confirm("Migrate all base64 product images to Storage? This may take a minute.")) return;
    setMigrating(true);
    try {
      const r = await migrateImages({ data: { adminKey: getAdminKey() } });
      toast.success(`Migrated ${r.updated} products (${r.mainConverted} main, ${r.galleryConverted} gallery)`);
      if (r.errors.length) console.warn("[migrate] errors", r.errors);
      productsStore.refresh?.();
    } catch (e: any) {
      toast.error(e?.message ?? "Migration failed");
    } finally {
      setMigrating(false);
    }
  };

  const runAddCustomCollection = async () => {
    if (!isAdmin || addingCollection) return;
    setAddingCollection(true);
    try {
      const result = await addSampleCollection();
      toast.success(result.added ? `Added ${result.added} custom products` : "Custom products are already in the store");
      await productsStore.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add custom products.");
    } finally {
      setAddingCollection(false);
    }
  };

  useEffect(() => {
    const sync = () => {
      setItems(productsStore.list());
      setShopEnabled(settingsStore.get().shopEnabled);
      // Sales count = order requests/inquiries per product id.
      const counts: Record<string, number> = {};
      inquiriesStore.list().forEach((i) => {
        if (!i.productId) return;
        counts[i.productId] = (counts[i.productId] ?? 0) + 1;
      });
      setSalesByProduct(counts);
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const buildPatch = (v: ProductForm) => {
    const stockNum = v.stock.trim() === "" ? null : Math.max(0, Math.floor(Number(v.stock) || 0));
    const discountNum = v.discountPrice.trim() === "" ? null : Math.max(0, parseFloat(v.discountPrice) || 0);
    return {
      name: v.name.trim().slice(0, 100),
      price: parseFloat(v.price) || 0,
      discountPrice: discountNum,
      description: v.description.trim().slice(0, 5000) || undefined,
      category: (v.category || undefined) as ProductCategory | undefined,
      image: v.image.trim() || undefined,
      images: splitLines(v.images).slice(0, 12),
      videos: splitLines(v.videos).slice(0, 6),
      stock: stockNum,
      url: v.url.trim() || undefined,
    };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await productsStore.add(buildPatch(form));
      setForm(EMPTY_FORM);
      toast.success("Product added");
    } catch (err: any) {
      toast.error(err?.message ?? "Could not add product. Make sure you are signed in as the admin owner.");
    }
  };

  const startEdit = async (p: Product) => {
    // Fetch the full row so gallery images/videos are populated (the list
    // cache intentionally omits these heavy fields for performance).
    const full = (await productsStore.getFull(p.id)) ?? p;
    setEditing((e) => ({
      ...e,
      [full.id]: {
        name: full.name,
        price: String(full.price ?? ""),
        discountPrice: full.discountPrice == null ? "" : String(full.discountPrice),
        description: full.description ?? "",
        image: full.image || "",
        images: joinLines(full.images),
        videos: joinLines(full.videos),
        stock: full.stock == null ? "" : String(full.stock),
        url: full.url || "",
        category: full.category ?? "",
      },
    }));
  };
  const cancelEdit = (id: string) =>
    setEditing((e) => {
      const { [id]: _omit, ...rest } = e;
      return rest;
    });
  const saveEdit = async (id: string) => {
    const v = editing[id];
    if (!v?.name.trim()) return;
    try {
      await productsStore.update(id, buildPatch(v));
      cancelEdit(id);
      toast.success("Product updated");
    } catch (err: any) {
      toast.error(err?.message ?? "Could not update product.");
    }
  };

  const toggleProductVisibility = async (product: Product) => {
    if (!isAdmin) return;
    try {
      const nextActive = product.isActive === false;
      await productsStore.update(product.id, { isActive: nextActive });
      toast.success(nextActive ? "Product is now visible in the shop" : "Product is now hidden from shoppers");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update product visibility.");
    }
  };

  const duplicateProduct = async (product: Product) => {
    if (!isAdmin || duplicatingId) return;
    setDuplicatingId(product.id);
    try {
      const original = (await productsStore.getFull(product.id)) ?? product;
      await productsStore.add({
        name: `${original.name} copy`.slice(0, 100),
        price: original.price,
        discountPrice: original.discountPrice,
        description: original.description,
        category: original.category,
        image: original.image,
        images: [...(original.images ?? [])],
        videos: [...(original.videos ?? [])],
        stock: original.stock,
        url: original.url,
      });
      toast.success("Product duplicated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not duplicate product.");
    } finally {
      setDuplicatingId(null);
    }
  };

  const grouped = useMemo(() => {
    const g: Record<string, Product[]> = { __uncat: [] };
    PRODUCT_CATEGORIES.forEach((c) => (g[c] = []));
    items.forEach((p) => {
      const key = p.category ?? "__uncat";
      if (!g[key]) g[key] = [];
      g[key].push(p);
    });
    return g;
  }, [items]);

  const visibleCats: (ProductCategory | "__uncat")[] =
    activeCat === "all"
      ? [...PRODUCT_CATEGORIES, "__uncat"]
      : activeCat === "uncat"
      ? ["__uncat"]
      : [activeCat];

  return (
    <section>
      <SectionHeader
        title="Products"
        subtitle={
          shopEnabled
            ? "Shop checkout is ON. All fields except name & price are optional. Add gallery images and videos to enrich the product page."
            : "Shop checkout is OFF. Add a payment / product URL below so visitors can buy via your hosted external link."
        }
      />

      {isAdmin && (
        <div className="mb-4 flex flex-wrap items-start gap-2">
          <button
            type="button"
            onClick={runMigrate}
            disabled={migrating}
            className="px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted disabled:opacity-60"
          >
            {migrating ? "Migrating images…" : "Migrate base64 images → Storage"}
          </button>
          <button
            type="button"
            onClick={() => void runAddCustomCollection()}
            disabled={addingCollection}
            className="px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted disabled:opacity-60"
          >
            {addingCollection ? "Adding collection…" : "Add doll & mask collection"}
          </button>
          <Link
            to="/uradmin/github-import"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted"
          >
            <Github className="size-4" aria-hidden="true" />
            GitHub import
          </Link>
        </div>
      )}
      {isAdmin && <AdminProductReviews products={items} />}

      {rolesLoading ? null : isSeller ? (
        <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-6 mb-6 grid sm:grid-cols-2 gap-4">
          <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name *" className="px-4 py-3 rounded-xl bg-background border border-border" />
          <input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price USD (optional)" className="px-4 py-3 rounded-xl bg-background border border-border" />
          <input type="number" step="0.01" min="0" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} placeholder="Discount price (lower price shows Sale tag)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory | "" })} className="px-4 py-3 rounded-xl bg-background border border-border">
            <option value="">— No category (optional) —</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="Stock available (blank = unlimited)" className="px-4 py-3 rounded-xl bg-background border border-border" />
          <div className="sm:col-span-2 space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Main image</label>
            <MediaFilePicker accept="image/*" label="Upload main image from device" onAdd={(urls) => setForm((f) => ({ ...f, image: urls[0] ?? f.image }))} />
            {form.image && <img src={form.image} alt="" className="size-20 rounded-lg object-cover border border-border" />}
            <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="…or paste image URL (optional)" className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs" />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Gallery images</label>
            <MediaFilePicker accept="image/*" label="Upload gallery images from device" onAdd={(urls) => setForm((f) => ({ ...f, images: appendLines(f.images, urls) }))} />
            <textarea rows={2} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="…or paste image URLs (one per line, optional)" className="w-full px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Videos</label>
            <MediaFilePicker accept="video/*" maxMb={10} label="Upload videos from device" onAdd={(urls) => setForm((f) => ({ ...f, videos: appendLines(f.videos, urls) }))} />
            <textarea rows={2} value={form.videos} onChange={(e) => setForm({ ...form, videos: e.target.value })} placeholder="…or paste video URLs — mp4 / webm (one per line, optional)" className="w-full px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
          </div>
          <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="Payment / Product URL (optional)" className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border" />
          <textarea maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Custom product description — supports long-form details, specs, line breaks" rows={5} className="sm:col-span-2 px-4 py-3 rounded-xl bg-background border border-border resize-y" />
          <button type="submit" className="sm:col-span-2 bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90">
            Add product
          </button>
        </form>
      ) : (
        <div className="bg-surface border border-dashed border-border rounded-2xl p-6 mb-6 text-sm text-muted-foreground">
          Only admin-approved sellers can add products. Approve a user from the <b>Sellers</b> tab to grant access.
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        <button onClick={() => setActiveCat("all")} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${activeCat === "all" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>All ({items.length})</button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button key={c} onClick={() => setActiveCat(c)} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${activeCat === c ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
            {c} ({grouped[c]?.length ?? 0})
          </button>
        ))}
        {grouped.__uncat.length > 0 && (
          <button onClick={() => setActiveCat("uncat")} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${activeCat === "uncat" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
            Uncategorized ({grouped.__uncat.length})
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No products yet.</p>
      ) : (
        <div className="space-y-8">
          {visibleCats.map((cat) => {
            const list = grouped[cat] ?? [];
            if (list.length === 0) return null;
            const label = cat === "__uncat" ? "Uncategorized" : cat;
            return (
              <div key={cat}>
                <h3 className="text-xs uppercase tracking-wider font-bold text-muted-foreground mb-3 flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent" /> {label} <span className="text-foreground/50">· {list.length}</span>
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {list.map((p, idx) => {
                    const e = editing[p.id];
                    if (e) {
                      return (
                        <div key={p.id} className="bg-surface border border-accent/40 rounded-xl p-3 flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
                          <div className="grid sm:grid-cols-2 gap-2">
                            <input maxLength={100} value={e.name} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, name: ev.target.value } }))} placeholder="Name" className="px-3 py-2 rounded-lg bg-background border border-border" />
                            <input type="number" step="0.01" min="0" value={e.price} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, price: ev.target.value } }))} placeholder="Price" className="px-3 py-2 rounded-lg bg-background border border-border" />
                            <select value={e.category} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, category: ev.target.value as ProductCategory | "" } }))} className="px-3 py-2 rounded-lg bg-background border border-border">
                              <option value="">— No category —</option>
                              {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <input type="number" min="0" step="1" value={e.stock} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, stock: ev.target.value } }))} placeholder="Stock (blank = unlimited)" className="px-3 py-2 rounded-lg bg-background border border-border" />
                            <input type="number" step="0.01" min="0" value={e.discountPrice} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, discountPrice: ev.target.value } }))} placeholder="Discount price (lower price shows Sale tag)" className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border" />
                          </div>
                          <input value={e.image} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, image: ev.target.value } }))} placeholder="Main image URL" className="px-3 py-2 rounded-lg bg-background border border-border" />
                          <MediaFilePicker accept="image/*" label="Pick main image from device" onAdd={(urls) => setEditing((s) => ({ ...s, [p.id]: { ...e, image: urls[0] ?? e.image } }))} />
                          <textarea rows={2} value={e.images} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, images: ev.target.value } }))} placeholder="Gallery images (one URL per line)" className="px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
                          <MediaFilePicker accept="image/*" label="Add gallery images from device" onAdd={(urls) => setEditing((s) => ({ ...s, [p.id]: { ...e, images: appendLines(e.images, urls) } }))} />
                          <textarea rows={2} value={e.videos} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, videos: ev.target.value } }))} placeholder="Videos (one URL per line)" className="px-3 py-2 rounded-lg bg-background border border-border resize-none font-mono text-xs" />
                          <MediaFilePicker accept="video/*" maxMb={10} label="Add videos from device" onAdd={(urls) => setEditing((s) => ({ ...s, [p.id]: { ...e, videos: appendLines(e.videos, urls) } }))} />
                          <input value={e.url} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, url: ev.target.value } }))} placeholder="Payment / Product URL" className="px-3 py-2 rounded-lg bg-background border border-border" />
                          <textarea maxLength={5000} rows={4} value={e.description} onChange={(ev) => setEditing((s) => ({ ...s, [p.id]: { ...e, description: ev.target.value } }))} placeholder="Custom product description" className="px-3 py-2 rounded-lg bg-background border border-border resize-y" />
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => cancelEdit(p.id)} className="text-sm px-4 py-2 rounded-lg border border-border hover:bg-muted">Cancel</button>
                            <button onClick={() => saveEdit(p.id)} className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground font-bold hover:opacity-90">Save</button>
                          </div>
                        </div>
                      );
                    }
                    const galleryCount = (p.images?.length ?? 0) + (p.videos?.length ?? 0) + (p.image ? 1 : 0);
                    return (
                      <RevealOnScroll key={p.id} delay={Math.min(idx, 8) * 60}>
                        <div className="bg-surface border border-border rounded-xl p-3 flex flex-col h-full">
                          <div className="aspect-square w-full rounded-lg overflow-hidden bg-muted mb-3 relative">
                            <AdminProductThumb id={p.id} />
                            {p.discountPrice != null && p.discountPrice < p.price && (
                              <span className="absolute left-2 top-2 bg-destructive px-2 py-1 text-[10px] font-bold uppercase text-destructive-foreground">Sale</span>
                            )}
                            {galleryCount > 1 && (
                              <span className="absolute top-2 right-2 rounded-full bg-primary/80 px-2 py-0.5 text-[10px] font-bold text-primary-foreground">+{galleryCount - 1}</span>
                            )}
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-sm leading-tight break-words">{p.name}</p>
                            {p.isActive === false && (
                              <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">Hidden</span>
                            )}
                          </div>
                          {p.price <= 0 ? (
                            <p className="mt-1 text-sm font-bold text-accent">Price on request</p>
                          ) : p.discountPrice != null && p.discountPrice < p.price ? (
                            <p className="text-sm mt-1">
                              <span className="text-accent font-bold">${p.discountPrice.toFixed(2)}</span>
                              <span className="ml-2 text-muted-foreground line-through">${p.price.toFixed(2)}</span>
                              {p.url && <span className="ml-1 text-[9px] text-muted-foreground uppercase">link</span>}
                            </p>
                          ) : (
                            <p className="text-accent font-bold text-sm mt-1">${(p.price ?? 0).toFixed(2)} {p.url && <span className="ml-1 text-[9px] text-muted-foreground uppercase">link</span>}</p>
                          )}
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Stock: {p.stock == null ? "Unlimited" : p.stock === 0 ? <span className="text-destructive font-bold">Out of stock</span> : p.stock}
                          </p>
                          <p className="text-[10px] font-bold text-accent mt-0.5">
                            Sales: {salesByProduct[p.id] ?? 0}
                          </p>
                          <div className="mt-3 pt-3 border-t border-border flex gap-2 justify-end">
                            {(isAdmin || (p.createdBy && p.createdBy === currentUserId)) ? (
                              <>
                                <button onClick={() => startEdit(p)} className="text-xs font-bold text-accent hover:underline">Edit</button>
                                <button onClick={() => { if (confirm(`Delete "${p.name}"? This cannot be undone.`)) productsStore.remove(p.id); }} className="text-xs font-bold text-destructive hover:underline">Delete</button>
                              </>
                            ) : (
                              <span className="text-[10px] text-muted-foreground italic">Listed by another seller</span>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void toggleProductVisibility(p)}
                                className="text-xs font-bold text-accent hover:underline"
                              >
                                {p.isActive === false ? "Show" : "Hide"}
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void duplicateProduct(p)}
                                disabled={duplicatingId !== null}
                                className="text-xs font-bold text-accent hover:underline disabled:opacity-50"
                              >
                                {duplicatingId === p.id ? "Duplicating…" : "Duplicate"}
                              </button>
                            )}
                          </div>
                        </div>
                      </RevealOnScroll>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ============= JOBS =============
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
      <SectionHeader title="Featured opportunities" subtitle="Custom job posts appear above the default listings on the homepage." />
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

// ============= NOTIFICATIONS =============
function NotificationsAdmin() {
  const send = useServerFn(adminSendNotification);
  const list = useServerFn(adminListUsers);
  const [users, setUsers] = useState<{ id: string; email: string | null; full_name: string | null }[]>([]);
  const [target, setTarget] = useState<string>("all");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    list({ data: { adminKey: getAdminKey() } }).then((r: any) => setUsers(r.items)).catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await send({ data: {
        adminKey: getAdminKey(),
        title: title.trim(),
        body: body.trim() || undefined,
        link: link.trim() || undefined,
        userId: target === "all" ? undefined : target,
      }});
      setMsg(`Notification sent to ${r.sent} user(s).`);
      setTitle(""); setBody(""); setLink("");
    } catch (e: any) { setErr(e?.message ?? "Failed to send"); }
    finally { setBusy(false); }
  };

  return (
    <section>
      <SectionHeader title="Send notification" subtitle="Broadcast a message to all users or send to one specific user." />
      <form onSubmit={submit} className="bg-surface border border-border rounded-2xl p-6 grid gap-4 max-w-2xl">
        <select value={target} onChange={(e) => setTarget(e.target.value)} className="px-4 py-3 rounded-xl bg-background border border-border">
          <option value="all">All users ({users.length})</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.email ?? u.full_name ?? u.id}</option>)}
        </select>
        <input required maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title *" className="px-4 py-3 rounded-xl bg-background border border-border" />
        <textarea maxLength={1000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message body (optional)" className="px-4 py-3 rounded-xl bg-background border border-border resize-none" />
        <input maxLength={280} value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (optional, e.g. /shop)" className="px-4 py-3 rounded-xl bg-background border border-border" />
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        {err && <p className="text-sm text-destructive">{err}</p>}
        <button type="submit" disabled={busy} className="bg-primary text-primary-foreground py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60">
          {busy ? "Sending…" : "Send notification"}
        </button>
      </form>
    </section>
  );
}

// ============= REFUND REQUESTS =============
type RefundReqRow = {
  id: string;
  user_id: string;
  transaction_id: string;
  status: "pending" | "approved" | "rejected";
  reason: string | null;
  payout_method: string | null;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  user_email: string | null;
  user_name: string | null;
  transaction: { id: string; description: string | null; amount_cents: number; status: string } | null;
  user_cards: { id: string; brand: string; last4: string; is_default: boolean }[];
};

function RefundsAdmin() {
  const list = useServerFn(adminListRefundRequests);
  const approve = useServerFn(adminApproveRefund);
  const reject = useServerFn(adminRejectRefund);
  const [items, setItems] = useState<RefundReqRow[]>([]);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const adminKey = getAdminKey();

  const refresh = async () => {
    try {
      const r = await list({ data: { adminKey, status: filter } });
      setItems(r.items as RefundReqRow[]);
    } catch (e: any) {
      setErr(e?.message ?? "Failed to load refund requests");
    }
  };

  useEffect(() => { refresh(); }, [filter]);

  const onApprove = async (row: RefundReqRow, payoutMethod: "wallet" | "card", paymentMethodId?: string) => {
    setErr(null); setMsg(null); setBusyId(row.id);
    try {
      await approve({ data: { adminKey, refundRequestId: row.id, payoutMethod, paymentMethodId, note: undefined } });
      setMsg(`Refund approved (${payoutMethod}).`);
      await refresh();
    } catch (e: any) { setErr(e?.message ?? "Could not approve refund"); }
    finally { setBusyId(null); }
  };

  const onReject = async (row: RefundReqRow) => {
    const note = prompt("Reason for declining this refund (shown to the customer):");
    if (!note) return;
    setErr(null); setMsg(null); setBusyId(row.id);
    try {
      await reject({ data: { adminKey, refundRequestId: row.id, note } });
      setMsg("Refund declined.");
      await refresh();
    } catch (e: any) { setErr(e?.message ?? "Could not decline refund"); }
    finally { setBusyId(null); }
  };

  return (
    <section>
      <SectionHeader title="Refund requests" subtitle="Review customer refund requests and choose how to issue the refund." />
      <div className="flex flex-wrap gap-2 mb-4">
        {(["pending", "approved", "rejected", "all"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${filter === s ? "bg-primary text-primary-foreground" : "bg-surface border border-border text-muted-foreground"}`}>
            {s}
          </button>
        ))}
      </div>
      {msg && <div className="mb-3 p-3 rounded-xl border border-accent/30 bg-accent/5 text-sm">{msg}</div>}
      {err && <div className="mb-3 p-3 rounded-xl border border-destructive/30 bg-destructive/5 text-sm text-destructive">{err}</div>}

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground bg-surface border border-dashed border-border rounded-2xl p-8 text-center">No {filter === "all" ? "" : filter} refund requests.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <RefundRow key={r.id} row={r} busy={busyId === r.id} onApprove={onApprove} onReject={onReject} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RefundRow({ row, busy, onApprove, onReject }: {
  row: RefundReqRow; busy: boolean;
  onApprove: (r: RefundReqRow, m: "wallet" | "card", pmId?: string) => void;
  onReject: (r: RefundReqRow) => void;
}) {
  const [cardId, setCardId] = useState(row.user_cards.find((c) => c.is_default)?.id ?? row.user_cards[0]?.id ?? "");
  const amount = row.transaction ? Math.abs(row.transaction.amount_cents) : 0;
  return (
    <li className="bg-surface border border-border rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="font-bold truncate">{row.transaction?.description ?? "Order"}</p>
          <p className="text-xs text-muted-foreground">
            {row.user_email ?? row.user_id} · Requested {new Date(row.created_at).toLocaleString()}
          </p>
          {row.reason && <p className="text-sm mt-1">Reason: <span className="text-muted-foreground">{row.reason}</span></p>}
          {row.admin_note && <p className="text-sm mt-1">Admin note: <span className="text-muted-foreground">{row.admin_note}</span></p>}
        </div>
        <div className="text-right">
          <p className="text-xl font-bold">${(amount / 100).toFixed(2)}</p>
          <p className={`text-xs font-bold uppercase tracking-wider ${row.status === "pending" ? "text-amber-600" : row.status === "approved" ? "text-emerald-600" : "text-rose-600"}`}>{row.status}</p>
        </div>
      </div>

      {row.status === "pending" && (
        <div className="pt-3 border-t border-border space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={busy} onClick={() => onApprove(row, "wallet")}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-60">
              Refund to wallet
            </button>
            {row.user_cards.length > 0 ? (
              <div className="flex items-center gap-2">
                <select value={cardId} onChange={(e) => setCardId(e.target.value)} className="px-3 py-2 rounded-xl bg-background border border-border text-sm">
                  {row.user_cards.map((c) => (
                    <option key={c.id} value={c.id}>{c.brand} •••• {c.last4}{c.is_default ? " (default)" : ""}</option>
                  ))}
                </select>
                <button disabled={busy || !cardId} onClick={() => onApprove(row, "card", cardId)}
                  className="px-4 py-2 rounded-xl border border-border font-bold text-sm hover:bg-muted disabled:opacity-60">
                  Refund to card
                </button>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">User has no saved card</span>
            )}
            <button disabled={busy} onClick={() => onReject(row)}
              className="px-4 py-2 rounded-xl border border-destructive/40 text-destructive font-bold text-sm hover:bg-destructive/5 disabled:opacity-60 ml-auto">
              Decline
            </button>
          </div>
        </div>
      )}

      {row.status !== "pending" && row.payout_method && (
        <p className="text-xs text-muted-foreground pt-2 border-t border-border">
          Reviewed {row.reviewed_at ? new Date(row.reviewed_at).toLocaleString() : ""} · Paid via {row.payout_method}
        </p>
      )}
    </li>
  );
}

// ============= RECYCLE BIN (deleted cards) =============
type DeletedCard = AdminCard & { deleted_at: string | null };

function RecycleBinAdmin() {
  const [section, setSection] = useState<"cards" | "products" | "applications">("cards");
  return (
    <section>
      <SectionHeader title="Recycle bin" subtitle="Restore deleted items or remove them permanently." />
      <div className="flex flex-wrap gap-2 mb-5">
        {([
          { id: "cards", label: "Saved cards" },
          { id: "products", label: "Products" },
          { id: "applications", label: "Applications" },
        ] as const).map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`px-4 py-2 rounded-full text-sm font-bold ${section === s.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/70"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {section === "cards" && <RecycleCards />}
      {section === "products" && <RecycleProducts />}
      {section === "applications" && <RecycleApplications />}
    </section>
  );
}

function RecycleCards() {
  const list = useServerFn(adminListDeletedCards);
  const restore = useServerFn(adminRestoreCard);
  const purge = useServerFn(adminPurgeCard);
  const [items, setItems] = useState<DeletedCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const r = await list({ data: { adminKey: getAdminKey() } });
      setItems(r.items as DeletedCard[]);
    } catch (e: any) { setErr(e?.message ?? "Failed to load recycle bin"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const handleRestore = async (id: string) => {
    setBusy(id);
    try { await restore({ data: { adminKey: getAdminKey(), cardId: id } }); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to restore"); }
    finally { setBusy(null); }
  };
  const handlePurge = async (id: string) => {
    if (!confirm("Permanently delete this card? This cannot be undone.")) return;
    setBusy(id);
    try { await purge({ data: { adminKey: getAdminKey(), cardId: id } }); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to delete"); }
    finally { setBusy(null); }
  };

  return (
    <div>
      <div className="flex gap-3 mb-4">
        <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No deleted cards.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((c) => {
            const billing = [c.billing_address_line1, c.billing_address_line2, c.billing_city, c.billing_state, c.billing_postal_code, c.billing_country].filter(Boolean).join(", ");
            return (
              <li key={c.id} className="bg-surface border border-border rounded-2xl p-5 opacity-95">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{c.user_name || "—"}</p>
                    <p className="text-xs text-muted-foreground truncate">{c.user_email ?? c.user_id}</p>
                  </div>
                  <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-destructive/15 text-destructive">Deleted</span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-muted to-surface border border-border p-4 mb-3">
                  <div className="flex items-center justify-between mb-6">
                    <CreditCard className="size-5 opacity-60" />
                    <span className="text-xs font-bold uppercase tracking-wider">{c.brand}</span>
                  </div>
                  <p className="font-mono text-lg tracking-widest break-all">{`•••• •••• •••• ${c.last4 ?? "····"}`}</p>
                  <div className="flex items-center justify-between mt-3 text-[11px] uppercase tracking-wider opacity-70">
                    <span>{c.cardholder ?? "—"}</span>
                    <span>EXP {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}</span>
                    <span>CVV •••</span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground mb-3">
                  Removed {c.deleted_at ? new Date(c.deleted_at).toLocaleString() : "—"} · {billing || "No billing address"}
                </p>
                <div className="flex gap-2">
                  <button onClick={() => handleRestore(c.id)} disabled={busy === c.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border font-semibold hover:bg-muted text-sm disabled:opacity-50">
                    <RotateCcw className="size-3.5" /> Restore
                  </button>
                  <button onClick={() => handlePurge(c.id)} disabled={busy === c.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground font-semibold hover:opacity-90 text-sm disabled:opacity-50">
                    <Trash2 className="size-3.5" /> Delete forever
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RecycleProducts() {
  const [items, setItems] = useState<Awaited<ReturnType<typeof productsStore.listDeleted>>>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try { setItems(await productsStore.listDeleted()); }
    catch (e: any) { setErr(e?.message ?? "Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const handleRestore = async (id: string) => {
    setBusy(id);
    try { await productsStore.restore(id); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to restore"); }
    finally { setBusy(null); }
  };
  const handlePurge = async (id: string, name: string) => {
    if (!confirm(`Permanently delete "${name}"? This cannot be undone.`)) return;
    setBusy(id);
    try { await productsStore.purge(id); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to delete"); }
    finally { setBusy(null); }
  };

  return (
    <div>
      <div className="flex gap-3 mb-4">
        <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No deleted products.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((p) => (
            <li key={p.id} className="bg-surface border border-border rounded-2xl p-5 flex gap-4">
              {p.image ? (
                <img src={p.image} alt={p.name} className="size-20 rounded-lg object-cover border border-border shrink-0" />
              ) : (
                <div className="size-20 rounded-lg bg-muted border border-border shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="font-bold truncate">{p.name}</p>
                  <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-destructive/15 text-destructive shrink-0">Deleted</span>
                </div>
                <p className="text-xs text-muted-foreground mb-1">
                  {p.category ?? "Uncategorized"} · ${p.price.toFixed(2)}
                </p>
                <p className="text-[11px] text-muted-foreground mb-3">
                  Removed {new Date(p.deletedAt).toLocaleString()}
                </p>
                <div className="flex gap-2">
                  <button onClick={() => handleRestore(p.id)} disabled={busy === p.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border font-semibold hover:bg-muted text-sm disabled:opacity-50">
                    <RotateCcw className="size-3.5" /> Restore
                  </button>
                  <button onClick={() => handlePurge(p.id, p.name)} disabled={busy === p.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground font-semibold hover:opacity-90 text-sm disabled:opacity-50">
                    <Trash2 className="size-3.5" /> Delete forever
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RecycleApplications() {
  const [items, setItems] = useState<Awaited<ReturnType<typeof applicationsStore.listDeleted>>>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try { setItems(await applicationsStore.listDeleted()); }
    catch (e: any) { setErr(e?.message ?? "Failed to load"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const handleRestore = async (id: string) => {
    setBusy(id);
    try { await applicationsStore.restore(id); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to restore"); }
    finally { setBusy(null); }
  };
  const handlePurge = async (id: string, name: string) => {
    if (!confirm(`Permanently delete application from ${name}? This cannot be undone.`)) return;
    setBusy(id);
    try { await applicationsStore.purge(id); await load(); }
    catch (e: any) { setErr(e?.message ?? "Failed to delete"); }
    finally { setBusy(null); }
  };

  return (
    <div>
      <div className="flex gap-3 mb-4">
        <button onClick={load} className="px-4 py-2.5 rounded-xl border border-border font-semibold hover:bg-muted">Refresh</button>
      </div>
      {err && <p className="text-sm text-destructive mb-3">{err}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No deleted applications.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((a) => (
            <li key={a.id} className="bg-surface border border-border rounded-2xl p-5">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="font-bold truncate">{a.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{a.email}</p>
                </div>
                <span className="text-[10px] uppercase font-bold px-2 py-1 rounded-full bg-destructive/15 text-destructive shrink-0">Deleted</span>
              </div>
              <p className="text-sm mb-1"><span className="font-semibold">Role:</span> {a.roleTitle}</p>
              <p className="text-xs text-muted-foreground mb-1">Status: {a.status}</p>
              <p className="text-[11px] text-muted-foreground mb-3">
                Submitted {new Date(a.createdAt).toLocaleString()} · Removed {new Date(a.deletedAt).toLocaleString()}
              </p>
              <div className="flex gap-2">
                <button onClick={() => handleRestore(a.id)} disabled={busy === a.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border font-semibold hover:bg-muted text-sm disabled:opacity-50">
                  <RotateCcw className="size-3.5" /> Restore
                </button>
                <button onClick={() => handlePurge(a.id, a.name)} disabled={busy === a.id} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground font-semibold hover:opacity-90 text-sm disabled:opacity-50">
                  <Trash2 className="size-3.5" /> Delete forever
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AdminProductThumb({ id }: { id: string }) {
  const src = useProductImage(id);
  if (!src) return null;
  return <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />;
}


