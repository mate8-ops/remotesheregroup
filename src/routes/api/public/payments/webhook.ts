import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { notifyAdminNewOrder } from "@/lib/email/admin-alert.server";
import { TEMPLATES } from "@/lib/email-templates/registry";
import { render } from "@react-email/components";
import * as React from "react";

const SITE_NAME = "remotesheregroup";
const SENDER_DOMAIN = "mail.remotespheregroup.com";
const FROM_DOMAIN = "remotespheregroup.com";

interface OrderItem {
  productId?: string;
  name: string;
  amountCents: number;
  quantity: number;
}

async function sendOrderConfirmation(
  recipient: string,
  fullName: string | null,
  orderId: string,
  items: OrderItem[],
  subtotalCents: number,
) {
  try {
    const template = TEMPLATES["order-confirmation"];
    if (!template) return;
    const props = {
      fullName: fullName ?? undefined,
      orderId,
      items: items.map((i) => ({
        name: i.name,
        qty: i.quantity,
        price: i.amountCents / 100,
      })),
      subtotal: subtotalCents / 100,
    };
    const element = React.createElement(template.component, props as any);
    const html = await render(element);
    const text = await render(element, { plainText: true });
    const subject =
      typeof template.subject === "function"
        ? template.subject(props as any)
        : template.subject;

    const messageId = crypto.randomUUID();
    await supabaseAdmin.from("email_send_log").insert({
      message_id: messageId,
      template_name: "order-confirmation",
      recipient_email: recipient,
      status: "pending",
    });
    await supabaseAdmin.rpc("enqueue_email", {
      queue_name: "transactional_emails",
      payload: {
        message_id: messageId,
        to: recipient,
        from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
        sender_domain: SENDER_DOMAIN,
        subject,
        html,
        text,
        purpose: "transactional",
        label: "order-confirmation",
        idempotency_key: messageId,
        queued_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.warn("sendOrderConfirmation failed", err);
  }
}

async function notifyAdminInApp(orderId: string, customerEmail: string, subtotalCents: number) {
  try {
    const { data: admins } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");
    const rows = (admins ?? [])
      .map((a) => a.user_id)
      .filter(Boolean)
      .map((uid) => ({
        user_id: uid,
        title: "New order received",
        body: `${customerEmail} placed an order for $${(subtotalCents / 100).toFixed(2)}`,
        type: "info",
        link: `/uradmin?order=${orderId}`,
      }));
    if (rows.length) await supabaseAdmin.from("notifications").insert(rows);
  } catch (err) {
    console.warn("notifyAdminInApp failed", err);
  }
}

async function handleCheckoutCompleted(session: any, env: StripeEnv) {
  const orderId: string | undefined = session.metadata?.order_id;
  if (!orderId) {
    console.error("[webhook] checkout.session.completed without order_id metadata", session.id);
    return;
  }

  // Load order, idempotency check
  const { data: order, error: loadErr } = await supabaseAdmin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (loadErr || !order) {
    console.error("[webhook] order not found", orderId, loadErr);
    return;
  }
  if (order.status === "paid") {
    console.log("[webhook] order already paid, skipping", orderId);
    return;
  }

  // Mark paid
  const customerEmail =
    (session.customer_details?.email as string) ||
    (session.customer_email as string) ||
    order.customer_email;
  const customerName =
    (session.customer_details?.name as string) || order.customer_name;

  const { error: upErr } = await supabaseAdmin
    .from("orders")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      stripe_payment_intent: session.payment_intent ?? null,
      stripe_session_id: session.id,
      customer_email: customerEmail,
      customer_name: customerName,
      environment: env,
    })
    .eq("id", orderId);
  if (upErr) {
    console.error("[webhook] failed to mark order paid", upErr);
    return;
  }

  const items: OrderItem[] = Array.isArray(order.items) ? (order.items as any) : [];

  // Decrement stock for each line item that has a productId
  for (const it of items) {
    if (it.productId) {
      const { error } = await supabaseAdmin.rpc("decrement_product_stock", {
        _product_id: it.productId,
        _qty: it.quantity,
      });
      if (error) console.warn("[webhook] stock decrement failed", it.productId, error);
    }
  }

  // Customer email
  if (customerEmail) {
    await sendOrderConfirmation(
      customerEmail,
      customerName ?? null,
      orderId,
      items,
      order.subtotal_cents,
    );
  }

  // Admin alert (email + in-app)
  const itemsSummary = items
    .map((i) => `${i.name} x${i.quantity}`)
    .join(", ")
    .slice(0, 500);
  await notifyAdminNewOrder({
    orderId,
    customerName: customerName ?? "",
    customerEmail: customerEmail ?? "",
    customerPhone: "",
    address: "",
    subtotal: order.subtotal_cents / 100,
    itemsSummary,
  });
  await notifyAdminInApp(orderId, customerEmail ?? "unknown", order.subtotal_cents);
}

async function handleCheckoutExpired(session: any) {
  const orderId: string | undefined = session.metadata?.order_id;
  if (!orderId) return;
  await supabaseAdmin
    .from("orders")
    .update({ status: "failed" })
    .eq("id", orderId)
    .eq("status", "pending");
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          console.error("Webhook missing/invalid env query parameter:", rawEnv);
          return Response.json({ received: true, ignored: "invalid env" });
        }
        const env: StripeEnv = rawEnv;
        try {
          const event = await verifyWebhook(request, env);
          switch (event.type) {
            case "checkout.session.completed":
            case "checkout.session.async_payment_succeeded":
              await handleCheckoutCompleted(event.data.object, env);
              break;
            case "checkout.session.expired":
            case "checkout.session.async_payment_failed":
              await handleCheckoutExpired(event.data.object);
              break;
            default:
              console.log("[webhook] unhandled event", event.type);
          }
          return Response.json({ received: true });
        } catch (e) {
          console.error("[webhook] error", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
