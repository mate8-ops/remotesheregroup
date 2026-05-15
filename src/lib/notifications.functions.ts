import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertAdmin(adminKey: string) {
  const { data } = await supabaseAdmin.from("admin_settings").select("access_key").eq("id", 1).maybeSingle();
  const stored = data?.access_key ?? "0001";
  if (adminKey !== stored) throw new Error("Unauthorized");
}

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    const unread = (data ?? []).filter((n: any) => !n.read).length;
    return { items: data ?? [], unread };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("notifications").update({ read: true }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const cartAddedSchema = z.object({
  productName: z.string().min(1).max(200),
  qty: z.number().int().min(1).max(999),
});

export const notifyCartAdded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof cartAddedSchema>) => cartAddedSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "Added to cart",
      body: `${data.productName}${data.qty > 1 ? ` × ${data.qty}` : ""} was added to your cart.`,
      type: "info",
      link: "/cart",
    });
    return { ok: true };
  });

const broadcastSchema = z.object({
  adminKey: z.string().min(1).max(64),
  title: z.string().min(1).max(140),
  body: z.string().max(1000).optional(),
  link: z.string().max(280).optional(),
  userId: z.string().uuid().optional(),
});

export const adminSendNotification = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof broadcastSchema>) => broadcastSchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    let userIds: string[] = [];
    if (data.userId) {
      userIds = [data.userId];
    } else {
      const { data: profiles, error } = await supabaseAdmin.from("profiles").select("id");
      if (error) throw new Error(error.message);
      userIds = (profiles ?? []).map((p: any) => p.id);
    }
    if (userIds.length === 0) return { sent: 0 };
    const rows = userIds.map((uid) => ({
      user_id: uid,
      title: data.title,
      body: data.body || null,
      type: "system",
      link: data.link || null,
    }));
    const { error } = await supabaseAdmin.from("notifications").insert(rows);
    if (error) throw new Error(error.message);
    return { sent: rows.length };
  });
