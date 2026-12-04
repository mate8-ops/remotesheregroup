import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Admin endpoints are gated by the access key stored in admin_settings.
const keySchema = z.object({ adminKey: z.string().min(1).max(64) });

async function getStoredKey(): Promise<string | null> {
  const { data } = await supabaseAdmin.from("admin_settings").select("access_key").eq("id", 1).maybeSingle();
  return data?.access_key ?? null;
}

async function assertAdmin(adminKey: string) {
  const stored = await getStoredKey();
  if (!stored || adminKey !== stored) throw new Error("Unauthorized");
}

export const adminListUsers = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);

    // Source of truth: auth.users (so every registered account always appears,
    // even if their profile row was never created by the signup trigger).
    const allAuthUsers: Array<{ id: string; email: string | null; created_at: string; user_metadata: Record<string, unknown> | null }> = [];
    let page = 1;
    // Paginate through auth users (default page size is 50).
    while (true) {
      const { data: pageData, error: authErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (authErr) throw new Error(authErr.message);
      const users = pageData?.users ?? [];
      allAuthUsers.push(
        ...users.map((u) => ({
          id: u.id,
          email: u.email ?? null,
          created_at: u.created_at,
          user_metadata: (u.user_metadata as Record<string, unknown> | null) ?? null,
        })),
      );
      if (users.length < 200) break;
      page += 1;
      if (page > 50) break; // hard safety cap
    }

    const ids = allAuthUsers.map((u) => u.id);
    const safeIds = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
    const [{ data: profiles }, { data: wallets }, { data: txCounts }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, full_name, email").in("id", safeIds),
      supabaseAdmin.from("wallets").select("user_id, balance_cents").in("user_id", safeIds),
      supabaseAdmin.from("transactions").select("user_id").in("user_id", safeIds),
    ]);

    const profMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    const byBal = new Map((wallets ?? []).map((w) => [w.user_id, w.balance_cents]));
    const counts = new Map<string, number>();
    (txCounts ?? []).forEach((t) => counts.set(t.user_id, (counts.get(t.user_id) ?? 0) + 1));

    const items = allAuthUsers
      .map((u) => {
        const p = profMap.get(u.id);
        const metaName = (u.user_metadata?.full_name as string | undefined) ?? null;
        return {
          id: u.id,
          full_name: p?.full_name ?? metaName,
          email: p?.email ?? u.email,
          created_at: u.created_at,
          balance_cents: byBal.get(u.id) ?? 0,
          transactions: counts.get(u.id) ?? 0,
        };
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

    return { items };
  });

export const adminListTransactions = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: txs, error } = await supabaseAdmin
      .from("transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((txs ?? []).map((t) => t.user_id)));
    const { data: profiles } = await supabaseAdmin.from("profiles").select("id, email, full_name").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
    return {
      items: (txs ?? []).map((t) => ({
        ...t,
        user_email: byUser.get(t.user_id)?.email ?? null,
        user_name: byUser.get(t.user_id)?.full_name ?? null,
      })),
    };
  });

const adjustSchema = z.object({
  adminKey: z.string().min(1).max(64),
  userId: z.string().uuid(),
  amountCents: z.number().int(),
  note: z.string().max(280).optional(),
});

export const adminAdjustBalance = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof adjustSchema>) => adjustSchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", data.userId).maybeSingle();
    if (!w) {
      await supabaseAdmin.from("wallets").insert({ user_id: data.userId, balance_cents: 0 });
    }
    const current = w?.balance_cents ?? 0;
    const next = current + data.amountCents;
    if (next < 0) throw new Error("Adjustment would result in negative balance");
    await supabaseAdmin.from("wallets").update({ balance_cents: next, updated_at: new Date().toISOString() }).eq("user_id", data.userId);
    await supabaseAdmin.from("transactions").insert({
      user_id: data.userId,
      type: "adjustment",
      amount_cents: data.amountCents,
      status: "completed",
      description: data.note ?? "Admin adjustment",
    });
    return { balance_cents: next };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; userId: string }) => z.object({ adminKey: z.string().min(1), userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListPaymentMethods = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: cards, error } = await supabaseAdmin
      .from("payment_methods")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((cards ?? []).map((c) => c.user_id)));
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name")
      .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
    return {
      items: (cards ?? []).map((c) => ({
        ...c,
        user_email: byUser.get(c.user_id)?.email ?? null,
        user_name: byUser.get(c.user_id)?.full_name ?? null,
      })),
    };
  });

export const adminListAddresses = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: addrs, error } = await supabaseAdmin
      .from("delivery_addresses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((addrs ?? []).map((a) => a.user_id)));
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name")
      .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
    return {
      items: (addrs ?? []).map((a) => ({
        ...a,
        user_email: byUser.get(a.user_id)?.email ?? null,
        user_name: byUser.get(a.user_id)?.full_name ?? null,
      })),
    };
  });

export const adminListDeletedCards = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: cards, error } = await supabaseAdmin
      .from("payment_methods")
      .select("*")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((cards ?? []).map((c) => c.user_id)));
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name")
      .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
    return {
      items: (cards ?? []).map((c) => ({
        ...c,
        user_email: byUser.get(c.user_id)?.email ?? null,
        user_name: byUser.get(c.user_id)?.full_name ?? null,
      })),
    };
  });

export const adminRestoreCard = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; cardId: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), cardId: z.string().uuid() }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin
      .from("payment_methods")
      .update({ deleted_at: null })
      .eq("id", data.cardId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminPurgeCard = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; cardId: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), cardId: z.string().uuid() }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin.from("payment_methods").delete().eq("id", data.cardId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== REFUND REQUESTS (admin review) ===================

export const adminListRefundRequests = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; status?: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), status: z.enum(["pending", "approved", "rejected", "all"]).optional() }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    let q = supabaseAdmin.from("refund_requests").select("*").order("created_at", { ascending: false }).limit(500);
    if (data.status && data.status !== "all") q = q.eq("status", data.status);
    const { data: reqs, error } = await q;
    if (error) throw new Error(error.message);

    const txIds = Array.from(new Set((reqs ?? []).map((r) => r.transaction_id)));
    const userIds = Array.from(new Set((reqs ?? []).map((r) => r.user_id)));
    const { data: txs } = await supabaseAdmin.from("transactions").select("*").in("id", txIds.length ? txIds : ["00000000-0000-0000-0000-000000000000"]);
    const { data: profiles } = await supabaseAdmin.from("profiles").select("id, email, full_name").in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
    const { data: cards } = await supabaseAdmin.from("payment_methods").select("id, user_id, brand, last4, is_default").in("user_id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);

    const txMap = new Map((txs ?? []).map((t) => [t.id, t]));
    const profMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    const cardsByUser = new Map<string, typeof cards>();
    (cards ?? []).forEach((c) => {
      const arr = cardsByUser.get(c.user_id) ?? [];
      arr.push(c as never);
      cardsByUser.set(c.user_id, arr as never);
    });

    return {
      items: (reqs ?? []).map((r) => ({
        ...r,
        transaction: txMap.get(r.transaction_id) ?? null,
        user_email: profMap.get(r.user_id)?.email ?? null,
        user_name: profMap.get(r.user_id)?.full_name ?? null,
        user_cards: cardsByUser.get(r.user_id) ?? [],
      })),
    };
  });

const approveSchema = z.object({
  adminKey: z.string().min(1).max(64),
  refundRequestId: z.string().uuid(),
  payoutMethod: z.enum(["wallet", "card"]),
  paymentMethodId: z.string().uuid().optional(),
  note: z.string().max(500).optional(),
});

export const adminApproveRefund = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof approveSchema>) => approveSchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: req } = await supabaseAdmin.from("refund_requests").select("*").eq("id", data.refundRequestId).single();
    if (!req) throw new Error("Refund request not found");
    if (req.status !== "pending") throw new Error("This request has already been reviewed");

    const { data: tx } = await supabaseAdmin.from("transactions").select("*").eq("id", req.transaction_id).single();
    if (!tx) throw new Error("Original order not found");
    if (tx.status === "refunded") throw new Error("Order already refunded");

    const refundCents = Math.abs(Number(tx.amount_cents));
    let newBalance: number | null = null;
    let cardLabel = "";

    if (data.payoutMethod === "wallet") {
      const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", req.user_id).single();
      newBalance = (w?.balance_cents ?? 0) + refundCents;
      await supabaseAdmin.from("wallets").update({ balance_cents: newBalance, updated_at: new Date().toISOString() }).eq("user_id", req.user_id);
    } else {
      if (!data.paymentMethodId) throw new Error("Select a card to refund to");
      const { data: pm } = await supabaseAdmin.from("payment_methods").select("brand, last4, user_id").eq("id", data.paymentMethodId).single();
      if (!pm || pm.user_id !== req.user_id) throw new Error("Card not found for this user");
      cardLabel = `${pm.brand} •••• ${pm.last4}`;
    }

    await supabaseAdmin.from("transactions").update({ status: "refunded" }).eq("id", tx.id);
    await supabaseAdmin.from("transactions").insert({
      user_id: req.user_id,
      type: "refund",
      amount_cents: refundCents,
      status: "completed",
      description: `Refund for ${tx.description ?? "order"}${data.payoutMethod === "card" ? ` to ${cardLabel}` : ""}`,
      payment_method_id: data.payoutMethod === "card" ? data.paymentMethodId : null,
      metadata: { originalTransactionId: tx.id, payoutMethod: data.payoutMethod } as never,
    });

    await supabaseAdmin.from("refund_requests").update({
      status: "approved",
      payout_method: data.payoutMethod,
      payout_payment_method_id: data.payoutMethod === "card" ? data.paymentMethodId : null,
      admin_note: data.note ?? null,
      reviewed_at: new Date().toISOString(),
    }).eq("id", req.id);

    const body = data.payoutMethod === "wallet"
      ? `Your refund of $${(refundCents / 100).toFixed(2)} has been credited to your wallet.`
      : `Your refund of $${(refundCents / 100).toFixed(2)} has been issued to your card ${cardLabel}. It will appear in 3–10 business days.`;
    await supabaseAdmin.from("notifications").insert({
      user_id: req.user_id,
      title: "Refund approved",
      body,
      type: "success",
      link: "/orders",
    });
    return { ok: true, balance_cents: newBalance };
  });

export const adminRejectRefund = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; refundRequestId: string; note: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), refundRequestId: z.string().uuid(), note: z.string().min(1).max(500) }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: req } = await supabaseAdmin.from("refund_requests").select("*").eq("id", data.refundRequestId).single();
    if (!req) throw new Error("Refund request not found");
    if (req.status !== "pending") throw new Error("This request has already been reviewed");

    await supabaseAdmin.from("refund_requests").update({
      status: "rejected",
      admin_note: data.note,
      reviewed_at: new Date().toISOString(),
    }).eq("id", req.id);

    await supabaseAdmin.from("notifications").insert({
      user_id: req.user_id,
      title: "Refund declined",
      body: `Your refund request was declined. Reason: ${data.note}`,
      type: "warning",
      link: "/orders",
    });
    return { ok: true };
  });

// =================== ADMIN ACCESS KEY & USER MANAGEMENT ===================

export const verifyAdminKey = createServerFn({ method: "POST" })
  .inputValidator((d: { key: string }) => z.object({ key: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const stored = await getStoredKey();
    return { ok: !!stored && stored === data.key };
  });

// Sign in as the admin owner using only the access key. Returns a magiclink
// token_hash that the client can pass to supabase.auth.verifyOtp to establish
// a session. Also ensures the owner has the admin role.
export const signInAdminWithAccessKey = createServerFn({ method: "POST" })
  .inputValidator((d: { key: string }) => z.object({ key: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const stored = await getStoredKey();
    if (!stored || stored !== data.key) throw new Error("Invalid access key.");

    const { data: row } = await supabaseAdmin
      .from("admin_settings")
      .select("owner_email, owner_user_id")
      .eq("id", 1)
      .maybeSingle();

    const email = row?.owner_email?.toLowerCase();
    if (!email) throw new Error("Admin owner email is not set. Set it from the Settings tab first.");

    let ownerId = row?.owner_user_id ?? null;
    if (!ownerId) {
      let page = 1;
      while (!ownerId && page <= 50) {
        const { data: pageData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
        if (listErr) throw new Error(listErr.message);
        const match = (pageData?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === email);
        if (match) ownerId = match.id;
        if ((pageData?.users ?? []).length < 200) break;
        page += 1;
      }
      if (!ownerId) {
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email,
          email_confirm: true,
        });
        if (createErr) throw new Error(createErr.message);
        ownerId = created.user?.id ?? null;
        if (!ownerId) throw new Error("Failed to create owner account.");
      }
      await supabaseAdmin
        .from("admin_settings")
        .update({ owner_user_id: ownerId, updated_at: new Date().toISOString() })
        .eq("id", 1);
    }

    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: ownerId, role: "admin" as const }, { onConflict: "user_id,role" });

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (linkErr) throw new Error(linkErr.message);
    const tokenHash = linkData?.properties?.hashed_token;
    if (!tokenHash) throw new Error("Could not generate sign-in token.");

    return { token_hash: tokenHash, email };
  });

export const adminGetSettings = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: row } = await supabaseAdmin
      .from("admin_settings")
      .select("owner_email, owner_user_id, notification_email, updated_at")
      .eq("id", 1)
      .maybeSingle();
    return row ?? { owner_email: null, owner_user_id: null, notification_email: null, updated_at: null };
  });

export const adminSetNotificationEmail = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; email: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), email: z.union([z.literal(""), z.string().trim().email().max(255)]) }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const email = data.email.trim().toLowerCase() || null;
    const { error } = await supabaseAdmin
      .from("admin_settings")
      .update({ notification_email: email, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminGetSiteActivity = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    const { data: rows, error } = await supabaseAdmin
      .from("site_activity_daily")
      .select("activity_date, activity_type, event_count")
      .gte("activity_date", since);
    if (error) throw new Error(error.message);
    const today = new Date().toISOString().slice(0, 10);
    const sum = (type: string, onlyToday = false) =>
      (rows ?? []).filter((r) => r.activity_type === type && (!onlyToday || r.activity_date === today))
        .reduce((n, r) => n + Number(r.event_count), 0);
    return {
      viewsToday: sum("page_view", true),
      exitsToday: sum("site_exit", true),
      views30: sum("page_view"),
      exits30: sum("site_exit"),
    };
  });

export const adminChangeAccessKey = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; newKey: string }) =>
    z.object({
      adminKey: z.string().min(1).max(64),
      newKey: z.string().min(4, "Access key must be at least 4 characters").max(16, "Access key must be at most 16 characters"),
    }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin
      .from("admin_settings")
      .update({ access_key: data.newKey, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetOwnerEmail = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; email: string }) =>
    z.object({ adminKey: z.string().min(1).max(64), email: z.string().email().max(255) }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const email = data.email.trim().toLowerCase();
    // The owner email is used for the access-key recovery flow.
    // Allow setting it whether or not the address is already registered —
    // it just won't have a linked user_id until that account signs up.
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("email", email)
      .maybeSingle();
    const { error } = await supabaseAdmin
      .from("admin_settings")
      .update({
        owner_email: email,
        owner_user_id: prof?.id ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true, registered: !!prof };
  });

export const adminCreateUser = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; email: string; password: string; fullName?: string }) =>
    z.object({
      adminKey: z.string().min(1).max(64),
      email: z.string().email().max(255),
      password: z.string().min(6).max(128),
      fullName: z.string().max(120).optional(),
    }).parse(d)
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const email = data.email.trim().toLowerCase();
    const fullName = data.fullName?.trim() ?? "";
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw new Error(error.message);
    const userId = created.user?.id;
    if (userId) {
      // Ensure profile + wallet rows exist (signup trigger may not be installed).
      await supabaseAdmin.from("profiles").upsert(
        {
          id: userId,
          full_name: fullName,
          email,
          referral_code: userId.replace(/-/g, "").slice(0, 10).toLowerCase(),
        },
        { onConflict: "id" },
      );
      await supabaseAdmin.from("wallets").upsert(
        { user_id: userId },
        { onConflict: "user_id" },
      );
    }
    return { id: userId ?? null, email: created.user?.email ?? null };
  });

// Public: verifies the email matches the stored owner email so the client
// can then call supabase.auth.resetPasswordForEmail. Returns ok regardless
// to avoid email enumeration when not a match.
// Sends an admin-owner password reset link IF the email matches the registered
// owner. Always returns the same neutral response to prevent email enumeration.
export const requestAdminOwnerReset = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; redirectTo: string }) =>
    z.object({ email: z.string().email().max(255), redirectTo: z.string().url().max(500) }).parse(d)
  )
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();

    // Restrict redirectTo to the app's own origins to prevent open-redirect
    // theft of password-recovery tokens. If the client-supplied URL is not
    // on an allowlisted origin, fall back to the canonical app reset page.
    const ALLOWED_ORIGINS = new Set([
      "https://remotespheregroup.com",
      "https://www.remotespheregroup.com",
      "https://remotesheregroup.lovable.app",
    ]);
    let safeRedirect = "https://remotespheregroup.com/reset-password";
    try {
      const u = new URL(data.redirectTo);
      const originOk =
        ALLOWED_ORIGINS.has(u.origin) ||
        u.hostname.endsWith(".lovable.app") ||
        u.hostname.endsWith(".lovable.dev");
      if (originOk) safeRedirect = u.toString();
    } catch {
      // keep fallback
    }

    const { data: row } = await supabaseAdmin
      .from("admin_settings")
      .select("owner_email")
      .eq("id", 1)
      .maybeSingle();
    const match = !!row?.owner_email && row.owner_email.toLowerCase() === email;
    if (match) {
      try {
        await supabaseAdmin.auth.resetPasswordForEmail(email, { redirectTo: safeRedirect });
      } catch (e) {
        console.error("[admin] reset email failed", e);
      }
    }
    // Neutral response — do not leak whether the email matches the owner.
    return { ok: true };
  });

// Authenticated: lets the registered owner set a new access key after
// completing the Supabase password-recovery flow.
export const setAccessKeyAsOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { newKey: string }) => z.object({ newKey: z.string().min(4, "Access key must be at least 4 characters").max(16, "Access key must be at most 16 characters") }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context as { userId: string; claims: Record<string, unknown> };
    const { data: row } = await supabaseAdmin
      .from("admin_settings")
      .select("owner_email, owner_user_id")
      .eq("id", 1)
      .maybeSingle();
    if (!row) throw new Error("Admin settings not initialized");
    const email = (claims.email as string | undefined)?.toLowerCase();
    const isOwner =
      (row.owner_user_id && row.owner_user_id === userId) ||
      (row.owner_email && email && row.owner_email.toLowerCase() === email);
    if (!isOwner) throw new Error("You are not the registered admin owner.");
    const { error } = await supabaseAdmin
      .from("admin_settings")
      .update({ access_key: data.newKey, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Returns the access key to any signed-in user who already has the admin role.
// Enables admins to enter /admin via any sign-in method without re-typing.
export const getAccessKeyIfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as { userId: string };
    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) return { key: null as string | null };
    const key = await getStoredKey();
    return { key };
  });

// Update the admin owner's login email and/or password.
const updateCredsSchema = z.object({
  adminKey: z.string().min(1).max(64),
  newEmail: z.string().email().max(255).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});
export const adminUpdateOwnerCredentials = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof updateCredsSchema>) => updateCredsSchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    if (!data.newEmail && !data.newPassword) throw new Error("Provide a new email or password.");

    const { data: row } = await supabaseAdmin
      .from("admin_settings")
      .select("owner_user_id, owner_email")
      .eq("id", 1)
      .maybeSingle();

    let ownerId = row?.owner_user_id ?? null;
    const newEmailLower = data.newEmail?.trim().toLowerCase();

    // If no owner yet, find or create an auth user using the new email so the
    // owner can be set up directly here — no separate owner-email step required.
    if (!ownerId) {
      const lookupEmail = newEmailLower ?? row?.owner_email?.toLowerCase();
      if (!lookupEmail) throw new Error("Enter a new email to register the admin owner.");

      let page = 1;
      while (!ownerId && page <= 50) {
        const { data: pageData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
        if (listErr) throw new Error(listErr.message);
        const match = (pageData?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === lookupEmail);
        if (match) ownerId = match.id;
        if ((pageData?.users ?? []).length < 200) break;
        page += 1;
      }

      if (!ownerId) {
        if (!data.newPassword) throw new Error("Enter both a new email and password to register the admin owner.");
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: lookupEmail,
          password: data.newPassword,
          email_confirm: true,
        });
        if (createErr) throw new Error(createErr.message);
        ownerId = created.user?.id ?? null;
        if (!ownerId) throw new Error("Failed to create owner account.");
        await supabaseAdmin.from("profiles").upsert(
          {
            id: ownerId,
            email: lookupEmail,
            full_name: "",
            referral_code: ownerId.replace(/-/g, "").slice(0, 10).toLowerCase(),
          },
          { onConflict: "id" },
        );
        await supabaseAdmin.from("wallets").upsert({ user_id: ownerId }, { onConflict: "user_id" });
      }
    }

    const patch: { email?: string; password?: string } = {};
    if (newEmailLower) patch.email = newEmailLower;
    if (data.newPassword) patch.password = data.newPassword;
    if (Object.keys(patch).length > 0) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(ownerId, patch);
      if (error) throw new Error(error.message);
    }

    await supabaseAdmin
      .from("admin_settings")
      .update({
        owner_user_id: ownerId,
        owner_email: patch.email ?? row?.owner_email ?? newEmailLower ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (patch.email) {
      await supabaseAdmin.from("profiles").update({ email: patch.email }).eq("id", ownerId);
    }

    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: ownerId, role: "admin" as const }, { onConflict: "user_id,role" });

    return { ok: true };
  });
