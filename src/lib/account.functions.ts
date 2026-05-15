import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const updateSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  email: z.string().email().max(255).optional(),
  phone: z.string().max(40).optional().nullable(),
});

export const updateAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof updateSchema>) => updateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context as { userId: string };
    const updates: { full_name?: string; email?: string; phone?: string | null; referral_code?: string } = {};
    if (typeof data.fullName === "string") updates.full_name = data.fullName.trim();
    if (typeof data.email === "string") updates.email = data.email.trim().toLowerCase();
    if (data.phone !== undefined) updates.phone = data.phone?.trim() || null;

    // Update auth user (email + metadata) so admin listing & login email stay in sync.
    const authUpdate: { email?: string; user_metadata?: Record<string, unknown> } = {};
    if (typeof data.email === "string") authUpdate.email = data.email.trim().toLowerCase();
    if (typeof data.fullName === "string") authUpdate.user_metadata = { full_name: data.fullName.trim() };
    if (Object.keys(authUpdate).length) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ...authUpdate,
        email_confirm: true,
      });
      if (error) throw new Error(error.message);
    }

    // Ensure profile row exists, then update.
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id, referral_code")
      .eq("id", userId)
      .maybeSingle();
    if (!existing) {
      await supabaseAdmin.from("profiles").insert({
        id: userId,
        ...updates,
        referral_code: userId.replace(/-/g, "").slice(0, 10).toLowerCase(),
      });
    } else {
      if (!existing.referral_code) {
        updates.referral_code = userId.replace(/-/g, "").slice(0, 10).toLowerCase();
      }
      if (Object.keys(updates).length) {
        const { error } = await supabaseAdmin.from("profiles").update(updates).eq("id", userId);
        if (error) throw new Error(error.message);
      }
    }
    return { ok: true };
  });

// Backfill: ensure the current user has a profile row + referral code.
export const ensureProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId, claims } = context as { userId: string; claims: Record<string, unknown> };
    const email = (claims.email as string | undefined) ?? null;
    const referral = userId.replace(/-/g, "").slice(0, 10).toLowerCase();
    await supabaseAdmin.from("profiles").upsert(
      { id: userId, email, referral_code: referral },
      { onConflict: "id", ignoreDuplicates: false },
    );
    // Don't overwrite an existing referral_code if one is already set.
    const { data: row } = await supabaseAdmin
      .from("profiles")
      .select("referral_code")
      .eq("id", userId)
      .maybeSingle();
    if (!row?.referral_code) {
      await supabaseAdmin.from("profiles").update({ referral_code: referral }).eq("id", userId);
    }
    await supabaseAdmin.from("wallets").upsert({ user_id: userId }, { onConflict: "user_id" });
    return { ok: true };
  });
