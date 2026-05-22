import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ItemSchema = z.object({
  productId: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  price: z.number().min(0),
  qty: z.number().int().min(1).max(9999),
  image: z.string().max(200000).optional().nullable(),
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

const ADMIN_EMAIL = "help@remotespheregroup.com";

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(opts: {
  title: string;
  intro: string;
  data: z.infer<typeof InputSchema>;
  subtotalCents: number;
  reqId: string;
}) {
  const rows = opts.data.items
    .map(
      (i) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${escHtml(i.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${i.qty}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${money(Math.round(i.price * 100))}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${money(Math.round(i.price * 100) * i.qty)}</td>
      </tr>`,
    )
    .join("");

  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#111">
    <h2 style="margin:0 0 8px">${escHtml(opts.title)}</h2>
    <p style="color:#555;margin:0 0 16px">${escHtml(opts.intro)}</p>
    <p style="margin:0 0 4px"><b>Request ID:</b> ${escHtml(opts.reqId)}</p>
    <h3 style="margin:20px 0 6px">Customer</h3>
    <p style="margin:2px 0"><b>Name:</b> ${escHtml(opts.data.fullName)}</p>
    <p style="margin:2px 0"><b>Email:</b> ${escHtml(opts.data.email)}</p>
    <p style="margin:2px 0"><b>Phone:</b> ${escHtml(opts.data.phone)}</p>
    <p style="margin:2px 0"><b>Delivery address:</b><br/>${escHtml(opts.data.address).replace(/\n/g, "<br/>")}</p>
    ${opts.data.notes ? `<p style="margin:8px 0"><b>Notes:</b><br/>${escHtml(opts.data.notes).replace(/\n/g, "<br/>")}</p>` : ""}
    <h3 style="margin:20px 0 6px">Items</h3>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <thead>
        <tr style="background:#f5f5f5">
          <th style="text-align:left;padding:8px">Item</th>
          <th style="text-align:center;padding:8px">Qty</th>
          <th style="text-align:right;padding:8px">Price</th>
          <th style="text-align:right;padding:8px">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="3" style="text-align:right;padding:10px;font-weight:bold">Subtotal</td>
        <td style="text-align:right;padding:10px;font-weight:bold">${money(opts.subtotalCents)}</td></tr>
      </tfoot>
    </table>
    <p style="color:#888;font-size:12px;margin-top:24px">Remote Sphere Group · this is not a payment receipt; our team will follow up with secure checkout details.</p>
  </div>`;
}

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey = process.env.LOVABLE_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!apiKey || !resendKey) return false;
  try {
    const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify({
        from: "Remote Sphere Group <onboarding@resend.dev>",
        to: [to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      console.error("[purchase-requests] resend error", res.status, await res.text());
      return false;
    }
    return true;
  } catch (e) {
    console.error("[purchase-requests] email failed", e);
    return false;
  }
}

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

    const reqId = row.id as string;
    const adminHtml = buildHtml({
      title: "New purchase request",
      intro: `A customer just submitted a "Request to buy now" from the ${data.source}.`,
      data,
      subtotalCents,
      reqId,
    });
    const userHtml = buildHtml({
      title: "We received your request 🛍️",
      intro: "Thanks for your order request — our team will reach out shortly with availability and secure checkout details. Below is a copy of your submission as a receipt.",
      data,
      subtotalCents,
      reqId,
    });

    const [adminOk, userOk] = await Promise.all([
      sendEmail(ADMIN_EMAIL, `New purchase request — ${data.fullName} (${money(subtotalCents)})`, adminHtml),
      sendEmail(data.email, `Your purchase request — ${money(subtotalCents)}`, userHtml),
    ]);
    const emailed = adminOk && userOk;
    if (emailed) {
      await supabaseAdmin.from("purchase_requests").update({ emailed: true }).eq("id", reqId);
    }
    return { ok: true, id: reqId, emailed };
  });
