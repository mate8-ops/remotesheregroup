import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Admin endpoints are gated by the access key (matches client ADMIN_ACCESS_KEY).
// This mirrors the existing access-key-only admin model already in the app.
const ADMIN_KEY = "0001";

const keySchema = z.object({ adminKey: z.string().min(1).max(64) });

function assertAdmin(adminKey: string) {
  if (adminKey !== ADMIN_KEY) throw new Error("Unauthorized");
}

export const adminListUsers = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    assertAdmin(data.adminKey);
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const ids = (profiles ?? []).map((p) => p.id);
    const { data: wallets } = await supabaseAdmin.from("wallets").select("user_id, balance_cents").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const { data: txCounts } = await supabaseAdmin.from("transactions").select("user_id").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

    const byBal = new Map((wallets ?? []).map((w) => [w.user_id, w.balance_cents]));
    const counts = new Map<string, number>();
    (txCounts ?? []).forEach((t) => counts.set(t.user_id, (counts.get(t.user_id) ?? 0) + 1));

    return {
      items: (profiles ?? []).map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        created_at: p.created_at,
        balance_cents: byBal.get(p.id) ?? 0,
        transactions: counts.get(p.id) ?? 0,
      })),
    };
  });

export const adminListTransactions = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    assertAdmin(data.adminKey);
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
    assertAdmin(data.adminKey);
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
    assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
