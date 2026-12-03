import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: "Terms & Conditions — Remote Sphere Group" },
    { name: "description", content: "Terms governing your use of the Remote Sphere Group website and services." },
    { property: "og:title", content: "Terms & Conditions — Remote Sphere Group" },
    { property: "og:description", content: "Read the terms that apply when using the Remote Sphere Group website and services." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Terms & Conditions">
      <P>By accessing remotespheregroups.com you agree to these Terms & Conditions. If you do not agree, please do not use the site.</P>
      <H2>Use of the site</H2>
      <UL items={[
        "You must be 18 or older to apply to listed roles",
        "You agree to provide accurate information when contacting us or applying",
        "You may not use the site for unlawful or fraudulent purposes",
      ]} />
      <H2>No guarantee of services or employment</H2>
      <P>Remote Sphere Group acts solely as an information and referral platform. We make <strong>no guarantee</strong> of employment, income, hiring outcomes, response times from third-party employers, or the quality, legality, or availability of any service or product referenced on this site. All listings and offerings are provided "as is" without warranty of any kind, express or implied.</P>
      <H2>Third-party content</H2>
      <P>Job listings and external links may originate from third parties. We are not responsible for their accuracy, hiring decisions, or actions.</P>
      <H2>Limitation of liability</H2>
      <P>To the fullest extent permitted by law, Remote Sphere Group shall not be liable for any indirect, incidental, or consequential damages arising from your use of the site or any third-party service referenced on it.</P>
      <H2>Changes</H2>
      <P>We may update these terms at any time. Continued use of the site constitutes acceptance of the updated terms.</P>
    </LegalLayout>
  ),
});
