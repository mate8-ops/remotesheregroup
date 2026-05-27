import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const keySchema = z.string().min(1).max(64);

async function assertAdmin(adminKey: string) {
  const { data } = await supabaseAdmin
    .from("admin_settings")
    .select("access_key")
    .eq("id", 1)
    .maybeSingle();
  const stored = data?.access_key ?? "0001";
  if (adminKey !== stored) throw new Error("Unauthorized");
}

/** List user ids that currently have the 'seller' role. */
export const adminListSellers = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) =>
    z.object({ adminKey: keySchema }).parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: rows, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "seller");
    if (error) throw new Error(error.message);
    return { ids: (rows ?? []).map((r) => r.user_id as string) };
  });

/** List sellers with profile details for the admin Sellers tab. */
/** Add a seller by email. Creates the auth user if missing, then grants the seller role. */
export const adminAddSellerByEmail = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; email: string; fullName?: string; password?: string }) =>
    z
      .object({
        adminKey: keySchema,
        email: z.string().trim().email().max(255),
        fullName: z.string().trim().max(120).optional(),
        password: z.string().min(8).max(72).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const email = data.email.toLowerCase();

    // Try to find existing user by email
    let userId: string | null = null;
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existing?.id) userId = existing.id as string;

    let created = false;
    let tempPassword: string | null = null;
    if (!userId) {
      // Create the user. If no password supplied, generate one.
      tempPassword = data.password ?? `Seller-${Math.random().toString(36).slice(2, 10)}!${Math.floor(Math.random() * 90 + 10)}`;
      const { data: createRes, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: data.fullName ?? "" },
      });
      if (createErr || !createRes.user) throw new Error(createErr?.message ?? "Failed to create user");
      userId = createRes.user.id;
      created = true;
    } else if (data.fullName) {
      await supabaseAdmin.from("profiles").update({ full_name: data.fullName }).eq("id", userId);
    }

    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: userId, role: "seller" as const },
        { onConflict: "user_id,role", ignoreDuplicates: true },
      );
    if (roleErr) throw new Error(roleErr.message);

    return { ok: true, userId, created, tempPassword };
  });

export const adminListSellersDetailed = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) =>
    z.object({ adminKey: keySchema }).parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { data: rows, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, created_at")
      .eq("role", "seller");
    if (error) throw new Error(error.message);
    const ids = (rows ?? []).map((r) => r.user_id as string);
    if (ids.length === 0) return { items: [] as Array<{ id: string; email: string | null; full_name: string | null; granted_at: string; product_count: number }> };

    const [{ data: profs }, { data: prods }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, email, full_name").in("id", ids),
      supabaseAdmin.from("products").select("created_by").in("created_by", ids).is("deleted_at", null),
    ]);
    const profMap = new Map<string, { email: string | null; full_name: string | null }>();
    (profs ?? []).forEach((p: any) => profMap.set(p.id, { email: p.email, full_name: p.full_name }));
    const countMap = new Map<string, number>();
    (prods ?? []).forEach((p: any) => countMap.set(p.created_by, (countMap.get(p.created_by) ?? 0) + 1));

    const items = (rows ?? []).map((r) => {
      const p = profMap.get(r.user_id as string);
      return {
        id: r.user_id as string,
        email: p?.email ?? null,
        full_name: p?.full_name ?? null,
        granted_at: r.created_at as string,
        product_count: countMap.get(r.user_id as string) ?? 0,
      };
    });
    return { items };
  });

export const adminGrantSeller = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; userId: string }) =>
    z.object({ adminKey: keySchema, userId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: data.userId, role: "seller" as const },
        { onConflict: "user_id,role", ignoreDuplicates: true },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminRevokeSeller = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string; userId: string }) =>
    z.object({ adminKey: keySchema, userId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", "seller");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Generate a product description via Lovable AI Gateway. Sellers/admins only. */
export const generateProductDescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name: string; category?: string; hints?: string }) =>
    z
      .object({
        name: z.string().min(1).max(200),
        category: z.string().max(80).optional(),
        hints: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context as { userId: string };
    // Restrict to sellers/admins to prevent abuse of paid AI credits.
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const allowed = (roles ?? []).some((r) => r.role === "seller" || r.role === "admin");
    if (!allowed) throw new Error("Only sellers can generate product descriptions");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

    const sys =
      "You write concise, persuasive e-commerce product descriptions. " +
      "Output 80-150 words in 2 short paragraphs: opening hook, then key " +
      "features and benefits. No headings, no markdown, no emojis, no price.";
    const user = [
      `Product name: ${data.name}`,
      data.category ? `Category: ${data.category}` : "",
      data.hints ? `Extra notes: ${data.hints}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: sys },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (res.status === 429) throw new Error("AI is rate limited. Try again shortly.");
      if (res.status === 402)
        throw new Error("AI credits exhausted. Add credits in Lovable Cloud settings.");
      throw new Error(`AI request failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error("Empty AI response");
    return { description: text };
  });
