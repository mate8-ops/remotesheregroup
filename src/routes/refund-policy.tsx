import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({ meta: [
    { title: "Refund, Return & Cancellation Policy — Remote Sphere Group" },
    { name: "description", content: "Read the refund, return, and cancellation terms for Remote Sphere Group purchases." },
    { property: "og:title", content: "Refund, Return & Cancellation Policy — Remote Sphere Group" },
    { property: "og:description", content: "Find the current return, refund, and cancellation policy for store purchases." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Refund, Return & Cancellation Policy">
      <P>Thank you for shopping with us. Please read this policy carefully before making a purchase.</P>

      <H2>Nature of Products</H2>
      <P>All items sold on this website are pre-owned (used) and may show signs of wear. Items are sold "as-is" unless otherwise stated.</P>

      <H2>Cancellations</H2>
      <P>Orders can only be canceled within <strong>12 hours</strong> of placing the order. After this period orders may already be processed and cannot be canceled.</P>

      <H2>Returns</H2>
      <P>We accept returns only if:</P>
      <UL items={[
        "The item arrives damaged, OR",
        "The item is significantly different from the description",
      ]} />
      <P>You must contact us within <strong>3 days of delivery</strong> to request a return. Returned items must be in the same condition as received.</P>

      <H2>Refunds</H2>
      <P>Once your return is received and inspected, we will notify you of approval. If approved:</P>
      <UL items={[
        "Refunds are sent only to your original payment method",
        "Processing time: 3–10 business days after the item is returned and cleared for refund",
      ]} />
      <P>You can submit a refund request directly from the Orders page in your account. Our team manually reviews every request and will respond within the processing window.</P>

      <H2>Non-Returnable Items</H2>
      <P>Due to the nature of used items, products sold "as-is" are not eligible for return unless defective or misrepresented.</P>
    </LegalLayout>
  ),
});
