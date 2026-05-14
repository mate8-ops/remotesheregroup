import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ====== USER WALLET ======

export const getMyWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    let { data } = await supabase.from("wallets").select("*").eq("user_id", userId).maybeSingle();
    if (!data) {
      await supabase.from("wallets").insert({ user_id: userId });
      const r = await supabase.from("wallets").select("*").eq("user_id", userId).maybeSingle();
      data = r.data;
    }
    return { balance_cents: data?.balance_cents ?? 0 };
  });

export const listMyPaymentMethods = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("payment_methods")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

const cardSchema = z.object({
  number: z.string().regex(/^\d{12,19}$/, "Card number must be 12–19 digits"),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(new Date().getFullYear()).max(new Date().getFullYear() + 20),
  cvc: z.string().regex(/^\d{3,4}$/),
  cardholder: z.string().min(1).max(120),
  makeDefault: z.boolean().optional(),
});

function detectBrand(num: string): string {
  if (/^4/.test(num)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
  if (/^3[47]/.test(num)) return "Amex";
  if (/^6(011|5)/.test(num)) return "Discover";
  return "Card";
}

export const addPaymentMethod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof cardSchema>) => cardSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const last4 = data.number.slice(-4);
    const brand = detectBrand(data.number);

    if (data.makeDefault) {
      await supabase.from("payment_methods").update({ is_default: false }).eq("user_id", userId);
    }
    const { data: row, error } = await supabase
      .from("payment_methods")
      .insert({
        user_id: userId,
        brand,
        last4,
        exp_month: data.expMonth,
        exp_year: data.expYear,
        cardholder: data.cardholder.trim().slice(0, 120),
        is_default: !!data.makeDefault,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const removePaymentMethod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("payment_methods").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setDefaultPaymentMethod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("payment_methods").update({ is_default: false }).eq("user_id", userId);
    const { error } = await supabase.from("payment_methods").update({ is_default: true }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const topupSchema = z.object({
  amountCents: z.number().int().min(100).max(1_000_000),
  paymentMethodId: z.string().uuid(),
});

export const topupWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof topupSchema>) => topupSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    // Use admin client so we can update balance and insert in the same trusted path.
    const { data: pm } = await supabaseAdmin
      .from("payment_methods")
      .select("id, brand, last4, user_id")
      .eq("id", data.paymentMethodId)
      .single();
    if (!pm || pm.user_id !== userId) throw new Error("Card not found");

    // Simulated payment success — when Stripe is enabled, this branch creates the PaymentIntent.
    const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", userId).single();
    const newBalance = (w?.balance_cents ?? 0) + data.amountCents;
    await supabaseAdmin.from("wallets").update({ balance_cents: newBalance, updated_at: new Date().toISOString() }).eq("user_id", userId);
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: userId,
        type: "topup",
        amount_cents: data.amountCents,
        status: "completed",
        description: `Top-up via ${pm.brand} •••• ${pm.last4}`,
        payment_method_id: pm.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { transactionId: tx.id, balance_cents: newBalance };
  });

const paySchema = z.object({
  amountCents: z.number().int().min(1),
  description: z.string().max(280),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const payWithBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof paySchema>) => paySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", userId).single();
    const bal = w?.balance_cents ?? 0;
    if (bal < data.amountCents) throw new Error("Insufficient balance");
    const newBalance = bal - data.amountCents;
    await supabaseAdmin.from("wallets").update({ balance_cents: newBalance, updated_at: new Date().toISOString() }).eq("user_id", userId);
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: userId,
        type: "purchase",
        amount_cents: -data.amountCents,
        status: "completed",
        description: data.description,
        metadata: (data.metadata ?? null) as never,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { transactionId: tx.id, balance_cents: newBalance };
  });

export const listMyTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });
