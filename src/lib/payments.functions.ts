import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type StripeEnv, createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const itemSchema = z.object({
  productId: z.string().uuid().optional(),
  name: z.string().min(1).max(255),
  amountCents: z.number().int().min(50),
  quantity: z.number().int().min(1).max(99),
  image: z.string().url().optional().or(z.literal("")),
});

const schema = z.object({
  items: z.array(itemSchema).min(1).max(50),
  customerEmail: z.string().email().optional().or(z.literal("")),
  customerName: z.string().max(255).optional().or(z.literal("")),
  userId: z.string().uuid().optional().or(z.literal("")),
  returnUrl: z.string().url(),
  environment: z.enum(["sandbox", "live"]),
});

type Input = z.infer<typeof schema>;
type Result = { clientSecret: string } | { error: string };

export const createCartCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: Input) => schema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    try {
      const subtotalCents = data.items.reduce(
        (n, i) => n + i.amountCents * i.quantity,
        0,
      );

      // Create a pending order row first so the cart contents are stored
      // server-side (Stripe metadata is too small for full cart payloads).
      const { data: order, error: orderErr } = await supabaseAdmin
        .from("orders")
        .insert({
          user_id: data.userId || null,
          customer_email: data.customerEmail || "unknown@example.com",
          customer_name: data.customerName || null,
          items: data.items,
          subtotal_cents: subtotalCents,
          status: "pending",
          environment: data.environment,
        })
        .select("id")
        .single();
      if (orderErr || !order) {
        console.error("[checkout] failed to create pending order", orderErr);
        return { error: "Could not start checkout" };
      }

      const stripe = createStripeClient(data.environment as StripeEnv);
      const session = await stripe.checkout.sessions.create({
        line_items: data.items.map((i) => ({
          price_data: {
            currency: "usd",
            product_data: {
              name: i.name,
              ...(i.image && /^https?:\/\//.test(i.image) ? { images: [i.image] } : {}),
            },
            unit_amount: i.amountCents,
          },
          quantity: i.quantity,
        })),
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        payment_intent_data: {
          description: data.items.map((i) => `${i.name} x${i.quantity}`).join(", ").slice(0, 480),
        },
        ...(data.customerEmail ? { customer_email: data.customerEmail } : {}),
        metadata: {
          order_id: order.id,
          ...(data.userId ? { user_id: data.userId } : {}),
        },
      });

      // Save the stripe session id back on the order so the webhook can
      // resolve it even if the metadata path fails for any reason.
      await supabaseAdmin
        .from("orders")
        .update({ stripe_session_id: session.id })
        .eq("id", order.id);

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
