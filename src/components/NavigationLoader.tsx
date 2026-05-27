import { useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

/** Shows a quick processing popup while navigating between routes. */
export function NavigationLoader() {
  const status = useRouterState({ select: (s) => s.status });
  if (status !== "pending") return null;
  return (
    <div className="fixed inset-0 z-[100] pointer-events-none flex items-start justify-center pt-6">
      <div className="pointer-events-auto bg-surface border border-border shadow-xl rounded-full px-5 py-2.5 flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
        <Loader2 className="size-4 animate-spin text-accent" />
        <span className="text-sm font-semibold">Processing…</span>
      </div>
    </div>
  );
}
