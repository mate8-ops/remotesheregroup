import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

/** Brief processing popup during route navigation. Auto-hides as a safety net. */
export function NavigationLoader() {
  const status = useRouterState({ select: (s) => s.status });
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (status !== "pending") { setShow(false); return; }
    // small debounce to avoid flashing on instant transitions
    const showTimer = setTimeout(() => setShow(true), 80);
    // safety net: never get stuck on screen
    const hideTimer = setTimeout(() => setShow(false), 2500);
    return () => { clearTimeout(showTimer); clearTimeout(hideTimer); };
  }, [status]);

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/40 backdrop-blur-sm animate-in fade-in duration-150 pointer-events-none">
      <div className="bg-surface border border-border shadow-2xl rounded-2xl px-7 py-5 flex items-center gap-3 animate-in zoom-in-95 fade-in duration-200">
        <Loader2 className="size-5 animate-spin text-accent" />
        <span className="text-base font-semibold">Processing…</span>
      </div>
    </div>
  );
}
