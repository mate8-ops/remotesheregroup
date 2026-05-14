import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({ meta: [{ title: "Refund & Return Policy — RemoteSpheregroup" }] }),
  component: () => (
    <LegalLayout title="Refund & Return Policy">
      <P>This policy applies to any paid service, product, or digital good purchased directly through RemoteSpheregroup, Inc.</P>
      <H2>Eligibility</H2>
      <UL items={[
        "Refund requests must be submitted within 7 days of purchase",
        "Items must be unused and in original condition where applicable",
        "Digital goods that have been accessed or downloaded may not be eligible",
      ]} />
      <H2>How to request a refund</H2>
      <P>
        Sign in and open the <strong>Orders</strong> page to request a refund on any eligible
        purchase with one click — funds are returned instantly to your wallet balance.
        For other inquiries, email support@remotespheregroups.com with your order details and the reason for your request.
        We respond within 5 business days.
      </P>
      <H2>Processing</H2>
      <P>Self-service refunds requested from your Orders page are credited to your wallet balance immediately. Refunds to the original payment method are issued within 7–10 business days after approval.</P>
      <H2>No guarantee</H2>
      <P>RemoteSpheregroup does not guarantee outcomes from any service, role, or referral provided through this site. Refunds are limited to direct purchases from us and do not extend to third-party employers, services, or products listed on the platform.</P>
    </LegalLayout>
  ),
});
