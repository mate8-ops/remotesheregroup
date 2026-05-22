import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
  userId: z.string().uuid().optional().nullable(),
});

export const submitPurchaseRequest = createServerFn({ method: "POST" })
  .inputValidator((input) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const subtotalCents = data.items.reduce(
      (n, i) => n + Math.round(i.price * 100) * i.qty,
      0,
    );

    const { data: row, error } = await supabaseAdmin
      .from("purchase_requests")
      .insert({
        user_id: data.userId ?? null,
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

    return { ok: true, id: row.id as string, emailed: false };
  });

export const listMyPurchaseRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("purchase_requests")
      .select("id,created_at,status,full_name,email,phone,address,notes,items,subtotal_cents,source")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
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
