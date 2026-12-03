import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/cookie-policy")({
  head: () => ({ meta: [
    { title: "Cookie Policy — Remote Sphere Group" },
    { name: "description", content: "Learn how Remote Sphere Group uses cookies and similar site technologies." },
    { property: "og:title", content: "Cookie Policy — Remote Sphere Group" },
    { property: "og:description", content: "Information about cookies and site preferences at Remote Sphere Group." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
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
