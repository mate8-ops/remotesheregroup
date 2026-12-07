export function homeDestination(remoteWorkEnabled: boolean | null): "storefront" | "remote-work" | null {
  if (remoteWorkEnabled === null) return null;
  return remoteWorkEnabled ? "remote-work" : "storefront";
}