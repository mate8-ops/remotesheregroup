import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: [
    { title: "Privacy Policy — Remote Sphere Group" },
    { name: "description", content: "How Remote Sphere Group collects, uses, and protects your personal information." },
    { property: "og:title", content: "Privacy Policy — Remote Sphere Group" },
    { property: "og:description", content: "Read how Remote Sphere Group handles personal information and privacy requests." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Privacy Policy">
      <P>This Privacy Policy describes how Remote Sphere Group, Inc. ("we", "us") collects and uses information when you visit remotespheregroups.com or interact with our services.</P>
      <H2>Information we collect</H2>
      <UL items={[
        "Contact details you submit through forms (name, email, phone)",
        "Application information you choose to share when applying for listed positions",
        "Standard log data (IP address, browser type, pages visited)",
        "Cookies and similar technologies for site functionality and analytics",
      ]} />
      <H2>How we use information</H2>
      <UL items={[
        "Respond to your inquiries and applications",
        "Connect you with third-party employers or service providers",
        "Improve site performance and user experience",
        "Comply with legal obligations",
      ]} />
      <H2>Sharing</H2>
      <P>We may share submitted application data with the third-party employer associated with the listing you apply to. We do not sell personal information.</P>
      <H2>Your rights</H2>
      <P>You may request access, correction, or deletion of your personal information at any time by emailing help@remotespheregroup.com.</P>
      <H2>No guarantee</H2>
      <P>While we take reasonable measures to safeguard your data, no internet transmission is fully secure. We make no guarantee regarding the outcome of any application or third-party service referenced on this site.</P>
    </LegalLayout>
  ),
});
