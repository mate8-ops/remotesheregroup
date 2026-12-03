import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/job-posting-rules")({
  head: () => ({ meta: [
    { title: "Job Posting Rules — Remote Sphere Group" },
    { name: "description", content: "Review the standards and prohibited content rules for listings on Remote Sphere Group." },
    { property: "og:title", content: "Job Posting Rules — Remote Sphere Group" },
    { property: "og:description", content: "Standards for accurate, safe, and fair work listings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Job Posting Rules">
      <P>These rules apply to all employers and recruiters who post listings on Remote Sphere Group.</P>
      <H2>Required standards</H2>
      <UL items={[
        "Listings must describe a real, currently available role",
        "Compensation, location, and work arrangement must be accurately stated",
        "No discriminatory language based on protected characteristics",
        "No requests for upfront fees from applicants",
      ]} />
      <H2>Prohibited content</H2>
      <UL items={[
        "Multi-level marketing or pyramid schemes",
        "Misleading titles or bait-and-switch listings",
        "Adult, illegal, or unsafe work",
      ]} />
      <H2>Enforcement</H2>
      <P>We reserve the right to remove any listing that violates these rules and to suspend repeat offenders.</P>
      <H2>No guarantee</H2>
      <P>While we review listings in good faith, Remote Sphere Group does not guarantee the accuracy, legitimacy, or outcome of any third-party job posting on the platform. Applicants should perform their own due diligence.</P>
    </LegalLayout>
  ),
});
