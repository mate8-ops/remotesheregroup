import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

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

/** Generate a product description via Lovable AI Gateway. */
export const generateProductDescription = createServerFn({ method: "POST" })
  .inputValidator((d: { name: string; category?: string; hints?: string }) =>
    z
      .object({
        name: z.string().min(1).max(200),
        category: z.string().max(80).optional(),
        hints: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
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
