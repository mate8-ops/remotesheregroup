import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Github, ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAccessKeyIfAdmin } from "@/lib/admin.functions";
import { clearAdminKey, productsStore, setAdminKey } from "@/lib/store";
import { GithubProductImporter } from "@/components/GithubProductImporter";
import logoMark from "@/assets/logo-remotesphere.png";

export const Route = createFileRoute("/uradmin_/github-import")({
  head: () => ({
    meta: [
      { title: "GitHub Product Import — Remote Sphere Group" },
      { name: "description", content: "Review and import store products from connected GitHub repositories." },
      { property: "og:title", content: "GitHub Product Import — Remote Sphere Group" },
      { property: "og:description", content: "Admin product import workspace for Remote Sphere Group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminGithubImportPage,
});

function AdminGithubImportPage() {
  const [status, setStatus] = useState<"checking" | "authed" | "denied">("checking");
  const fetchKeyIfAdmin = useServerFn(getAccessKeyIfAdmin);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session?.user) {
          if (alive) setStatus("denied");
          return;
        }
        const res = await fetchKeyIfAdmin({ data: {} as never });
        if (!alive) return;
        if (res?.key) {
          setAdminKey(res.key);
          setStatus("authed");
        } else {
          setStatus("denied");
        }
      } catch {
        if (alive) setStatus("denied");
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSignOut = () => {
    clearAdminKey();
    setStatus("denied");
  };

  if (status === "checking") {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
        <p className="text-sm text-muted-foreground">Verifying admin access…</p>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-6">
        <div className="bg-surface border border-border rounded-2xl p-8 w-full max-w-sm space-y-4 text-center">
          <Github className="size-8 mx-auto text-accent" aria-hidden="true" />
          <h1 className="text-xl font-bold">Admin sign-in required</h1>
          <p className="text-sm text-muted-foreground">
            Sign in to the Admin dashboard to browse repositories and import products from GitHub.
          </p>
          <Link
            to="/uradmin"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Go to Admin sign-in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/uradmin" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-accent shrink-0">
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Admin</span>
            </Link>
            <Link to="/" className="hidden sm:flex items-center" aria-label="Remote Sphere Group home">
              <img src={logoMark} alt="Remote Sphere Group logo" width={48} height={48} className="size-12 object-contain" />
            </Link>
            <span className="text-xs uppercase tracking-wider px-2 py-1 rounded bg-accent/10 text-accent font-bold truncate">
              GitHub Import
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/shop" search={{ cat: undefined }} className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-accent">
              <ShoppingBag className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">View shop</span>
            </Link>
            <button type="button" onClick={onSignOut} className="text-sm font-medium hover:text-accent">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Github className="size-7 text-accent shrink-0" aria-hidden="true" />
            GitHub Product Import
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse repositories from your connected GitHub account, review product items, and publish selected items directly to your store.
          </p>
        </div>

        <GithubProductImporter onImported={() => productsStore.refresh()} />
      </main>
    </div>
  );
}