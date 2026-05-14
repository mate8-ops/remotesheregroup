import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, H2, P, UL } from "@/components/LegalLayout";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications — RemoteSpheregroup" }] }),
  component: () => (
    <LegalLayout title="Notifications">
      <P>Manage how and when RemoteSpheregroup contacts you about new roles, application updates, and important account information.</P>
      <H2>Types of notifications</H2>
      <UL items={[
        "Role alerts matching your saved preferences",
        "Application status updates from listed employers",
        "Account security notices",
        "Occasional product news",
      ]} />
      <H2>Managing preferences</H2>
      <P>You can opt out of marketing communications at any time using the unsubscribe link in any email, or by emailing support@remotespheregroups.com. Essential security and account notices cannot be disabled.</P>
      <H2>No guarantee</H2>
      <P>Notification timing depends on third-party employers and email providers. RemoteSpheregroup does not guarantee delivery, response, or hiring outcomes from any notification sent through the platform.</P>
    </LegalLayout>
  ),
});
