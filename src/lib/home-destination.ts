export function homeDestination(remoteWorkEnabled: boolean | null): "/" | "/careers" | null {
  if (remoteWorkEnabled === null) return null;
  return remoteWorkEnabled ? "/careers" : "/";
}