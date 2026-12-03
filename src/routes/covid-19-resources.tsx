import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/covid-19-resources")({
  head: () => ({ meta: [
    { title: "COVID-19 Resources — Remote Sphere Group" },
    { name: "description", content: "Remote work and public-health resources curated by Remote Sphere Group." },
    { property: "og:title", content: "COVID-19 Resources — Remote Sphere Group" },
    { property: "og:description", content: "Find public-health and remote-work wellbeing resources." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <LegalLayout title="COVID-19 Resources">
      <P>We've gathered links to trusted public health resources to help our remote workforce stay informed.</P>
      <H2>Health authorities</H2>
      <UL items={[
        "Centers for Disease Control and Prevention (CDC) — cdc.gov",
        "World Health Organization (WHO) — who.int",
        "Your state or local health department",
      ]} />
      <H2>Working remotely safely</H2>
      <UL items={[
        "Maintain a dedicated workspace and ergonomic setup",
        "Take regular breaks for movement and screen rest",
        "Stay connected with your team and check in on wellbeing",
      ]} />
      <H2>No guarantee</H2>
      <P>This page links to external resources for informational purposes only. Remote Sphere Group does not provide medical advice and does not guarantee the accuracy, availability, or outcomes of any third-party service or resource referenced here.</P>
    </LegalLayout>
  ),
});
