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
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

const cardSchema = z.object({
  number: z.string().transform((s) => s.replace(/\D/g, "")).pipe(z.string().regex(/^\d{12,19}$/, "Card number must be 12–19 digits")),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(2000).max(2100),
  cvc: z.string().regex(/^\d{3,4}$/, "CVC must be 3 or 4 digits"),
  cardholder: z.string().trim().min(1, "Cardholder name is required").max(120),
  makeDefault: z.boolean().optional(),
  billingAddressLine1: z.string().trim().max(200).optional().or(z.literal("")),
  billingAddressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  billingCity: z.string().trim().max(100).optional().or(z.literal("")),
  billingState: z.string().trim().max(100).optional().or(z.literal("")),
  billingPostalCode: z.string().trim().max(20).optional().or(z.literal("")),
  billingCountry: z.string().trim().max(100).optional().or(z.literal("")),
}).refine((d) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return d.expYear > y || (d.expYear === y && d.expMonth >= m);
}, { message: "Card is expired", path: ["expMonth"] });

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
        billing_address_line1: data.billingAddressLine1 || null,
        billing_address_line2: data.billingAddressLine2 || null,
        billing_city: data.billingCity || null,
        billing_state: data.billingState || null,
        billing_postal_code: data.billingPostalCode || null,
        billing_country: data.billingCountry || null,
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
    const { error } = await supabase
      .from("payment_methods")
      .update({ deleted_at: new Date().toISOString(), is_default: false })
      .eq("id", data.id);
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
    const { data: pm } = await supabaseAdmin
      .from("payment_methods")
      .select("id, brand, last4, user_id")
      .eq("id", data.paymentMethodId)
      .single();
    if (!pm || pm.user_id !== userId) throw new Error("Card not found");

    // Top-ups are recorded as pending — funds are NOT credited until the
    // payment is confirmed. They appear in the user's history as unavailable.
    const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", userId).single();
    const currentBalance = w?.balance_cents ?? 0;
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: userId,
        type: "topup",
        amount_cents: data.amountCents,
        status: "pending",
        description: `Top-up via ${pm.brand} •••• ${pm.last4} (processing)`,
        payment_method_id: pm.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "Top-up received",
      body: `Your $${(data.amountCents / 100).toFixed(2)} top-up is being processed. Funds will appear in your balance once confirmed.`,
      type: "info",
      link: "/wallet",
    });
    return { transactionId: tx.id, balance_cents: currentBalance, pending_cents: data.amountCents };
  });

const payItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.number().int().min(1).max(9999),
});

const paySchema = z.object({
  items: z.array(payItemSchema).min(1).max(50),
  description: z.string().max(280),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const payWithBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof paySchema>) => paySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // Server-side price resolution: never trust client-supplied totals.
    const productIds = Array.from(new Set(data.items.map((i) => i.productId)));
    const { data: products, error: prodErr } = await supabaseAdmin
      .from("products")
      .select("id, price_cents, discount_price_cents, stock")
      .in("id", productIds);
    if (prodErr) throw new Error(prodErr.message);
    const priceMap = new Map(
      (products ?? []).map((p) => [
        p.id as string,
        (p.discount_price_cents ?? p.price_cents) as number,
      ]),
    );
    let amountCents = 0;
    for (const item of data.items) {
      const price = priceMap.get(item.productId);
      if (price == null) throw new Error("Product unavailable");
      amountCents += price * item.qty;
    }
    if (amountCents < 1) throw new Error("Invalid order total");

    const { data: w } = await supabaseAdmin.from("wallets").select("balance_cents").eq("user_id", userId).single();
    const bal = w?.balance_cents ?? 0;
    if (bal < amountCents) throw new Error("Insufficient balance");
    const newBalance = bal - amountCents;
    await supabaseAdmin.from("wallets").update({ balance_cents: newBalance, updated_at: new Date().toISOString() }).eq("user_id", userId);
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: userId,
        type: "purchase",
        amount_cents: -amountCents,
        status: "completed",
        description: data.description,
        metadata: ({ ...(data.metadata ?? {}), items: data.items }) as never,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "Order processed",
      body: `${data.description} — $${(amountCents / 100).toFixed(2)} paid from wallet.`,
      type: "success",
      link: "/orders",
    });
    return { transactionId: tx.id, balance_cents: newBalance, amount_cents: amountCents };
  });

const manualOrderSchema = z.object({
  amountCents: z.number().int().min(1),
  description: z.string().max(280),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const recordManualOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof manualOrderSchema>) => manualOrderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: tx, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: userId,
        type: "purchase",
        amount_cents: -data.amountCents,
        status: "pending",
        description: data.description,
        metadata: ({ ...(data.metadata ?? {}), paidWith: "invoice" }) as never,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "Order received",
      body: `${data.description} — $${(data.amountCents / 100).toFixed(2)}. We'll notify you when it's processed.`,
      type: "info",
      link: "/orders",
    });
    return { transactionId: tx.id };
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

export const REFUND_WINDOW_DAYS = 3;
export const REFUND_WINDOW_LABEL = "3 days";
export const REFUND_PROCESSING_LABEL = "3–10 business days";

export const listMyPurchases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .eq("type", "purchase")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const { data: reqs } = await supabaseAdmin
      .from("refund_requests")
      .select("id, transaction_id, status, created_at, payout_method, admin_note")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return {
      items: data ?? [],
      refundRequests: reqs ?? [],
      refundWindowDays: REFUND_WINDOW_DAYS,
    };
  });

// Customer-initiated refund REQUEST. Does NOT move funds — admin reviews and approves.
export const requestRefund = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { transactionId: string; reason?: string }) =>
    z.object({ transactionId: z.string().uuid(), reason: z.string().max(500).optional() }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: tx } = await supabaseAdmin
      .from("transactions")
      .select("*")
      .eq("id", data.transactionId)
      .single();
    if (!tx || tx.user_id !== userId) throw new Error("Order not found");
    if (tx.type !== "purchase") throw new Error("Only purchases can be refunded");
    if (tx.status !== "completed") throw new Error("This order is not eligible for a refund");
    const ageMs = Date.now() - new Date(tx.created_at).getTime();
    if (ageMs > REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
      throw new Error(`Refund window of ${REFUND_WINDOW_DAYS} days has passed`);
    }
    // Prevent duplicate pending requests for the same order
    const { data: existing } = await supabaseAdmin
      .from("refund_requests")
      .select("id")
      .eq("transaction_id", tx.id)
      .eq("status", "pending")
      .maybeSingle();
    if (existing) throw new Error("A refund request for this order is already under review");

    const { data: req, error } = await supabaseAdmin
      .from("refund_requests")
      .insert({
        user_id: userId,
        transaction_id: tx.id,
        reason: data.reason ?? null,
        status: "pending",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "Refund requested",
      body: `We received your refund request for "${tx.description ?? "your order"}". Our team will review it and respond within ${REFUND_PROCESSING_LABEL}.`,
      type: "info",
      link: "/orders",
    });
    return { refundRequestId: req.id };
  });
