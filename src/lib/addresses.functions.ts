import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const addressInput = z.object({
  label: z.string().trim().max(40).optional().nullable(),
  recipient: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(100).optional().nullable(),
  postal_code: z.string().trim().min(1).max(20),
  country: z.string().trim().min(2).max(80),
  is_default: z.boolean().optional(),
});

export const listMyAddresses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("delivery_addresses")
      .select("*")
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

export const createMyAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => addressInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.is_default) {
      await supabase.from("delivery_addresses").update({ is_default: false }).eq("user_id", userId);
    }
    const { data: existing } = await supabase.from("delivery_addresses").select("id").eq("user_id", userId).limit(1);
    const isFirst = !existing || existing.length === 0;
    const { data: row, error } = await supabase
      .from("delivery_addresses")
      .insert({ ...data, user_id: userId, is_default: data.is_default ?? isFirst })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { address: row };
  });

export const updateMyAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => addressInput.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, ...patch } = data;
    if (patch.is_default) {
      await supabase.from("delivery_addresses").update({ is_default: false }).eq("user_id", userId);
    }
    const { error } = await supabase.from("delivery_addresses").update(patch).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMyAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("delivery_addresses").delete().eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setDefaultAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("delivery_addresses").update({ is_default: false }).eq("user_id", userId);
    const { error } = await supabase.from("delivery_addresses").update({ is_default: true }).eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
