import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCartCheckout } from "@/lib/payments.functions";

interface Props {
  items: { productId?: string; name: string; amountCents: number; quantity: number; image?: string }[];
  customerEmail?: string;
  customerName?: string;
  userId?: string;
  returnUrl: string;
}

export function StripeEmbeddedCheckout({ items, customerEmail, customerName, userId, returnUrl }: Props) {
  const fetchClientSecret = async (): Promise<string> => {
    const result = await createCartCheckout({
      data: {
        items,
        customerEmail: customerEmail || "",
        customerName: customerName || "",
        userId: userId || "",
        returnUrl,
        environment: getStripeEnvironment(),
      },
    });
    if ("error" in result) throw new Error(result.error);
    if (!result.clientSecret) throw new Error("Stripe did not return a client secret");
    return result.clientSecret;
  };

  return (
    <div id="checkout">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
