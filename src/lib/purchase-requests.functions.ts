import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { notifyAdminNewOrder } from "@/lib/email/admin-alert.server";

const ItemSchema = z.object({
  productId: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  price: z.number().min(0),
  qty: z.number().int().min(1).max(9999),
});

const InputSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(1).max(40),
  address: z.string().trim().min(1).max(1000),
  notes: z.string().trim().max(1000).optional(),
  items: z.array(ItemSchema).min(1).max(50),
  source: z.enum(["product", "cart"]),
});

// Resolve the acting user from the request's Authorization header, if present.
// Never trust a client-supplied userId — that would let anyone inject orders
// into another user's account.
async function resolveUserIdFromRequest(): Promise<string | null> {
  try {
    const req = getRequest();
    const authHeader = req?.headers?.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return null;
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return null;
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

export const submitPurchaseRequest = createServerFn({ method: "POST" })
  .inputValidator((input) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const subtotalCents = data.items.reduce(
      (n, i) => n + Math.round(i.price * 100) * i.qty,
      0,
    );

    const userId = await resolveUserIdFromRequest();

    const { data: row, error } = await supabaseAdmin
      .from("purchase_requests")
      .insert({
        user_id: userId,
        full_name: data.fullName,
        email: data.email,
        phone: data.phone,
        address: data.address,
        notes: data.notes ?? null,
        items: data.items as any,
        subtotal_cents: subtotalCents,
        source: data.source,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const itemsSummary = data.items
      .map((i) => `${i.name} × ${i.qty}`)
      .join(", ");
    // Fire-and-forget — do not block the response if the email fails.
    notifyAdminNewOrder({
      orderId: String(row.id).slice(0, 8),
      customerName: data.fullName,
      customerEmail: data.email,
      customerPhone: data.phone,
      address: data.address,
      subtotal: subtotalCents / 100,
      itemsSummary,
    }).catch(() => {});

    return { ok: true, id: row.id as string, emailed: true };
  });


export const listMyPurchaseRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("purchase_requests")
      .select("id,created_at,status,full_name,email,phone,address,notes,items,subtotal_cents,source,tracking_status,tracking_carrier,tracking_number,tracking_location,tracking_url,tracking_updates,shipped_at,delivered_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const lookupOrderTracking = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      orderId: z.string().trim().min(4).max(64),
      email: z.string().trim().email().max(255),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const idTrim = data.orderId.trim().toLowerCase();
    const emailLower = data.email.trim().toLowerCase();
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    const hexRe = /^[0-9a-f]{4,}$/;

    let query = supabaseAdmin
      .from("purchase_requests")
      .select("id,created_at,status,full_name,email,address,items,subtotal_cents,tracking_status,tracking_carrier,tracking_number,tracking_location,tracking_url,tracking_updates,shipped_at,delivered_at")
      .ilike("email", emailLower)
      .limit(1);

    if (uuidRe.test(idTrim)) {
      query = query.eq("id", idTrim);
    } else if (hexRe.test(idTrim)) {
      // Cast uuid to text so we can prefix-match short order IDs (e.g. "a1b2c3d4")
      query = query.filter("id::text", "ilike", `${idTrim}%`);
    } else {
      return { found: false as const };
    }

    const { data: row, error } = await query.maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return { found: false as const };
    return { found: true as const, order: row };
  });

export const updatePurchaseRequestTracking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      tracking_status: z.enum(["pending", "processing", "shipped", "in_transit", "out_for_delivery", "delivered", "returned"]),
      tracking_carrier: z.string().trim().max(80).optional().nullable(),
      tracking_number: z.string().trim().max(120).optional().nullable(),
      tracking_location: z.string().trim().max(255).optional().nullable(),
      tracking_url: z.string().trim().url().max(500).optional().nullable().or(z.literal("")),
      note: z.string().trim().max(500).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw new Error("Forbidden");

    const { data: existing, error: getErr } = await supabaseAdmin
      .from("purchase_requests")
      .select("tracking_updates,shipped_at,delivered_at")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);

    const updates = Array.isArray(existing?.tracking_updates) ? (existing!.tracking_updates as any[]) : [];
    updates.unshift({
      at: new Date().toISOString(),
      status: data.tracking_status,
      location: data.tracking_location ?? null,
      note: data.note ?? null,
    });

    const patch = {
      tracking_status: data.tracking_status,
      tracking_carrier: data.tracking_carrier ?? null,
      tracking_number: data.tracking_number ?? null,
      tracking_location: data.tracking_location ?? null,
      tracking_url: data.tracking_url || null,
      tracking_updates: updates.slice(0, 50),
      shipped_at: data.tracking_status === "shipped" && !existing?.shipped_at ? new Date().toISOString() : (existing?.shipped_at ?? null),
      delivered_at: data.tracking_status === "delivered" && !existing?.delivered_at ? new Date().toISOString() : (existing?.delivered_at ?? null),
    };

    const { error } = await supabaseAdmin
      .from("purchase_requests")
      .update(patch)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const listAllPurchaseRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw new Error("Forbidden");
    const { data, error } = await supabaseAdmin
      .from("purchase_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updatePurchaseRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["new", "in_progress", "completed", "cancelled"]),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw new Error("Forbidden");
    const { error } = await supabaseAdmin
      .from("purchase_requests")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePurchaseRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw new Error("Forbidden");
    const { error } = await supabaseAdmin.from("purchase_requests").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
