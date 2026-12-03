import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Copy, Loader2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { ensureProfile, updateAccount } from "@/lib/account.functions";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [
    { title: "My Profile — Remote Sphere Group" },
    { name: "description", content: "Manage your Remote Sphere Group account details, photo, and referral link." },
    { property: "og:title", content: "My Profile — Remote Sphere Group" },
    { property: "og:description", content: "Manage your account profile and saved information." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ProfilePage,
});

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  referral_code: string | null;
};

function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ensureFn = useServerFn(ensureProfile);
  const updateFn = useServerFn(updateAccount);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate({ to: "/login", search: { redirect: "/profile" } });
      return;
    }
    (async () => {
      // Make sure the profile row + referral code exist for this account.
      try { await ensureFn(); } catch { /* ignore */ }
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone, avatar_url, referral_code")
        .eq("id", user.id)
        .maybeSingle();
      if (error) setErr(error.message);
      if (data) {
        setProfile(data as Profile);
        setForm({
          full_name: data.full_name ?? "",
          email: data.email ?? user.email ?? "",
          phone: data.phone ?? "",
        });
      } else {
        setForm({ full_name: "", email: user.email ?? "", phone: "" });
      }
      setLoading(false);
    })();
  }, [user, authLoading, navigate, ensureFn]);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await updateFn({
        data: {
          fullName: form.full_name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim() || null,
        },
      });
      setProfile((p) =>
        p
          ? { ...p, full_name: form.full_name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() || null }
          : p,
      );
      setMsg("Profile saved.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const onPickFile = () => fileInputRef.current?.click();

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      setErr("Please select an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErr("Image must be under 5MB.");
      return;
    }
    setUploading(true);
    setErr(null);
    setMsg(null);
    const ext = file.name.split(".").pop() || "png";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true, cacheControl: "3600" });
    if (upErr) {
      setUploading(false);
      setErr(upErr.message);
      return;
    }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = pub.publicUrl;
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ avatar_url: url })
      .eq("id", user.id);
    setUploading(false);
    if (updErr) {
      setErr(updErr.message);
      return;
    }
    setProfile((p) => (p ? { ...p, avatar_url: url } : p));
    setMsg("Profile picture updated.");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const referralUrl =
    profile?.referral_code && typeof window !== "undefined"
      ? `${window.location.origin}/?ref=${profile.referral_code}`
      : "";

  const copyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setErr("Unable to copy. Please copy manually.");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-2">My Profile</h1>
        <p className="text-sm text-muted-foreground mb-8">Manage your account info, profile picture, and referral link.</p>

        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>
        ) : (
          <div className="space-y-8">
            {(msg || err) && (
              <div className={`text-sm px-3 py-2 rounded-lg ${err ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"}`}>
                {err || msg}
              </div>
            )}

            {/* Avatar */}
            <section className="bg-surface border border-border rounded-2xl p-6 flex items-center gap-5">
              <div className="relative">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="Profile" className="size-20 rounded-full object-cover border border-border" />
                ) : (
                  <div className="size-20 rounded-full bg-accent text-accent-foreground inline-flex items-center justify-center text-2xl font-bold uppercase">
                    {(profile?.full_name?.charAt(0) || profile?.email?.charAt(0) || "?")}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onPickFile}
                  disabled={uploading}
                  aria-label="Change photo"
                  className="absolute -bottom-1 -right-1 size-8 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center border-2 border-surface hover:opacity-90 disabled:opacity-60"
                >
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={onUpload} className="hidden" />
              </div>
              <div>
                <div className="font-bold text-lg">{profile?.full_name || "Unnamed"}</div>
                <div className="text-sm text-muted-foreground">{profile?.email}</div>
                <button type="button" onClick={onPickFile} className="text-xs font-semibold text-accent hover:underline mt-1">
                  Upload from device
                </button>
              </div>
            </section>

            {/* Account info */}
            <form onSubmit={onSave} className="bg-surface border border-border rounded-2xl p-6 space-y-4">
              <h2 className="font-bold text-lg">Account info</h2>
              <label className="block text-sm">
                <span className="font-semibold">Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border"
                  required
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border"
                  required
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Phone number</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 555 000 1234"
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-bold hover:opacity-90 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </form>

            {/* Referral */}
            <section className="bg-surface border border-border rounded-2xl p-6 space-y-3">
              <h2 className="font-bold text-lg">Your referral link</h2>
              <p className="text-sm text-muted-foreground">Share this link with friends. Your code: <span className="font-mono font-semibold text-foreground">{profile?.referral_code}</span></p>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={referralUrl}
                  className="flex-1 px-4 py-3 rounded-xl bg-background border border-border font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={copyReferral}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90"
                >
                  {copied ? <><Check className="size-4" /> Copied</> : <><Copy className="size-4" /> Copy</>}
                </button>
              </div>
            </section>

            <div className="flex gap-3 text-sm">
              <Link to="/addresses" className="text-accent font-semibold hover:underline">Manage addresses</Link>
              <span className="text-muted-foreground">·</span>
              <Link to="/orders" className="text-accent font-semibold hover:underline">Orders</Link>
            </div>
          </div>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
