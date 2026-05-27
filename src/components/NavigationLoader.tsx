import { useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

/** Shows a quick processing popup while navigating between routes. */
export function NavigationLoader() {
  const status = useRouterState({ select: (s) => s.status });
  if (status !== "pending") return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-surface border border-border shadow-2xl rounded-2xl px-7 py-5 flex items-center gap-3 animate-in zoom-in-95 fade-in duration-200">
        <Loader2 className="size-5 animate-spin text-accent" />
        <span className="text-base font-semibold">Processing…</span>
      </div>
    </div>
  );
}
