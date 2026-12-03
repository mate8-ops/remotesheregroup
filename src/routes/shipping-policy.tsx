import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/shipping-policy")({
  head: () => ({ meta: [
    { title: "Shipping Policy — Remote Sphere Group" },
    { name: "description", content: "Review processing, delivery, and carrier information for Remote Sphere Group purchases." },
    { property: "og:title", content: "Shipping Policy — Remote Sphere Group" },
    { property: "og:description", content: "Shipping and delivery information for Remote Sphere Group store orders." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Shipping Policy">
      <P>This policy applies to physical goods purchased through Remote Sphere Group, Inc.</P>
      <H2>Processing</H2>
      <UL items={[
        "Orders are processed within 1–3 business days",
        "Shipping confirmations are sent via email with tracking",
        "Delivery times vary by destination and carrier",
      ]} />
      <H2>Domestic shipping (US)</H2>
      <P>Standard shipping typically takes 3–7 business days. Expedited options are available at checkout.</P>
      <H2>International</H2>
      <P>International orders may be subject to customs duties and taxes, which are the recipient's responsibility.</P>
      <H2>No guarantee</H2>
      <P>Remote Sphere Group is not responsible for carrier delays, lost packages once handed off to the carrier, or any third-party fulfillment outcomes. We make no guarantee on the services or products provided through this site.</P>
    </LegalLayout>
  ),
});
