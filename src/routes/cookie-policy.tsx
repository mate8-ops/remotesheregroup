import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/cookie-policy")({
  head: () => ({ meta: [{ title: "Cookie Policy — Remote Sphere Group" }] }),
  component: () => (
    <LegalLayout title="Cookie Policy">
      <P>We use cookies and similar technologies to operate this website and improve your experience.</P>
      <H2>Types of cookies</H2>
      <UL items={[
        "Essential cookies — required for the site to function",
        "Analytics cookies — help us understand site usage",
        "Preference cookies — remember your choices",
      ]} />
      <H2>Managing cookies</H2>
      <P>You can disable cookies through your browser settings. Some site features may not work without them.</P>
      <H2>No guarantee</H2>
      <P>This website provides information and listings as a referral service only and does not guarantee the services, products, or outcomes referenced through cookies, analytics, or any other site feature.</P>
    </LegalLayout>
  ),
});
