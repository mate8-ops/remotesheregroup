import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/corporate-responsibility")({
  head: () => ({ meta: [
    { title: "Corporate Responsibility — Remote Sphere Group" },
    { name: "description", content: "Read about Remote Sphere Group’s commitments to integrity, worker dignity, inclusion, and privacy." },
    { property: "og:title", content: "Corporate Responsibility — Remote Sphere Group" },
    { property: "og:description", content: "Remote Sphere Group’s commitments and standards for responsible work." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="Corporate Responsibility">
      <P>Remote Sphere Group is committed to operating with integrity and contributing positively to the communities we serve.</P>
      <H2>Our commitments</H2>
      <UL items={[
        "Equal opportunity — we promote inclusive hiring across our partner network",
        "Worker dignity — we vet listings to discourage exploitative practices",
        "Sustainability — as a remote-first business, we minimize commuting and office overhead",
        "Privacy by design — we collect only the data we need",
      ]} />
      <H2>Reporting concerns</H2>
      <P>If you encounter a listing or partner that violates these principles, email help@remotespheregroup.com.</P>
      <H2>No guarantee</H2>
      <P>These commitments describe our intent and ongoing effort. They do not constitute a guarantee of the practices, services, or outcomes of any third-party employer or partner referenced on this site.</P>
    </LegalLayout>
  ),
});
