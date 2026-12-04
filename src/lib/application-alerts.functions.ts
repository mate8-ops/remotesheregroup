import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public: called right after an applicant submits. Sends at most one admin alert
// per application (guarded by admin_notified_at) and returns nothing private.
export const notifyApplicationSubmitted = createServerFn({ method: "POST" })
  .inputValidator((d: { applicationId: string }) => z.object({ applicationId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendAdminAlert } = await import("@/lib/email/admin-alert.server");
    const { data: claimed } = await supabaseAdmin
      .from("applications")
      .update({ admin_notified_at: new Date().toISOString() })
      .eq("id", data.applicationId)
      .is("admin_notified_at", null)
      .gte("created_at", new Date(Date.now() - 15 * 60000).toISOString())
      .select("id, role_title, name, email")
      .maybeSingle();
    if (claimed) {
      await sendAdminAlert("new-application-alert", {
        applicationId: claimed.id,
        roleTitle: claimed.role_title,
        candidateName: claimed.name,
        candidateEmail: claimed.email,
      });
    }
    return { ok: true };
  });
