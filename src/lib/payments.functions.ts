import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type StripeEnv, createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";

const itemSchema = z.object({
  name: z.string().min(1).max(255),
  amountCents: z.number().int().min(50),
  quantity: z.number().int().min(1).max(99),
  image: z.string().url().optional().or(z.literal("")),
});

const schema = z.object({
  items: z.array(itemSchema).min(1).max(50),
  customerEmail: z.string().email().optional().or(z.literal("")),
  returnUrl: z.string().url(),
  environment: z.enum(["sandbox", "live"]),
});

type Input = z.infer<typeof schema>;

type Result = { clientSecret: string } | { error: string };

export const createCartCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: Input) => schema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    try {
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
      });
      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
