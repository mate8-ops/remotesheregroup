import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({ meta: [{ title: "Refund & Return Policy — RemoteSpheregroup" }] }),
  component: () => (
    <LegalLayout title="Refund & Return Policy">
      <P>This policy applies to any paid service, product, or digital good purchased directly through RemoteSpheregroup, Inc.</P>
      <H2>Eligibility</H2>
      <UL items={[
        "Refund requests must be submitted within 14 days of purchase",
        "Items must be unused and in original condition where applicable",
        "Digital goods that have been accessed or downloaded may not be eligible",
      ]} />
      <H2>How to request a refund</H2>
      <P>Email support@remotespheregroups.com with your order details and the reason for your request. We will respond within 5 business days.</P>
      <H2>Processing</H2>
      <P>Approved refunds are issued to the original payment method within 7–10 business days.</P>
      <H2>No guarantee</H2>
      <P>RemoteSpheregroup does not guarantee outcomes from any service, role, or referral provided through this site. Refunds are limited to direct purchases from us and do not extend to third-party employers, services, or products listed on the platform.</P>
    </LegalLayout>
  ),
});
