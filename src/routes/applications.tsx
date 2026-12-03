import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { supabase } from "@/integrations/supabase/client";
import { applicationsStore, type Application, type ApplicationStatus } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { FileText, Image as ImageIcon, ExternalLink } from "lucide-react";
import { ApplicantConversation } from "@/components/ApplicationMessages";

export const Route = createFileRoute("/applications")({
  head: () => ({ meta: [
    { title: "Your Applications — Remote Sphere Group" },
    { name: "description", content: "Review the status of your work applications submitted through Remote Sphere Group." },
    { property: "og:title", content: "Your Applications — Remote Sphere Group" },
    { property: "og:description", content: "Review the status of your work applications." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { redirect: "/applications" } });
  },
  component: MyApplicationsPage,
});

const STATUS_LABEL: Record<ApplicationStatus, { label: string; cls: string }> = {
  submitted: { label: "Submitted", cls: "bg-muted text-foreground" },
  under_review: { label: "Under review", cls: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400" },
  interview: { label: "Interview", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-400" },
  accepted: { label: "Accepted", cls: "bg-green-500/15 text-green-700 dark:text-green-400" },
  rejected: { label: "Not selected", cls: "bg-destructive/15 text-destructive" },
};

function MyApplicationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => {
      const all = applicationsStore.list();
      setItems(user ? all.filter((a) => a.userId === user.id) : []);
      setLoading(false);
    };
    sync();
    applicationsStore.refresh().then(sync);
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, [user]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <ShopHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Your applications</h1>
            <p className="text-sm text-muted-foreground mt-1">Track every role you've applied for and current status.</p>
          </div>
          <Link to="/apply" search={{ role: undefined }} className="px-5 py-2.5 rounded-xl bg-accent text-accent-foreground text-sm font-bold hover:opacity-90">
            Apply for another role
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-10 text-center">
            <p className="font-semibold mb-2">No applications yet.</p>
            <p className="text-sm text-muted-foreground mb-5">Submit your first application to start tracking it here.</p>
            <Link to="/apply" search={{ role: undefined }} className="inline-block px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold">Start application</Link>
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((a) => (
              <ApplicationCard key={a.id} app={a} />
            ))}
          </ul>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}

function ApplicationCard({ app }: { app: Application }) {
  const s = STATUS_LABEL[app.status] ?? STATUS_LABEL.submitted;
  return (
    <li className="bg-surface border border-border rounded-2xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="font-bold text-lg break-words">{app.roleTitle}</h2>
          <p className="text-xs text-muted-foreground">Submitted {new Date(app.createdAt).toLocaleString()}</p>
        </div>
        <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${s.cls}`}>{s.label}</span>
      </div>
      {app.adminNote && (
        <div className="bg-background border border-border rounded-xl p-3 text-sm mb-3">
          <p className="text-xs uppercase font-bold text-muted-foreground mb-1">Note from team</p>
          <p className="whitespace-pre-wrap break-words">{app.adminNote}</p>
        </div>
      )}
      {app.documents.length > 0 && (
        <div>
          <p className="text-xs uppercase font-bold text-muted-foreground mb-2">Uploaded documents</p>
          <ul className="flex flex-wrap gap-2">
            {app.documents.map((d) => (
              <DocChip key={d.path} doc={d} />
            ))}
          </ul>
        </div>
      )}
      <ApplicantConversation applicationId={app.id} />
    </li>
  );
}

function DocChip({ doc }: { doc: { name: string; path: string; kind: string } }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    supabase.storage.from("application-docs").createSignedUrl(doc.path, 3600).then((r) => {
      if (r.data?.signedUrl) setUrl(r.data.signedUrl);
    });
  }, [doc.path]);
  return (
    <li>
      <a
        href={url ?? "#"}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold hover:bg-muted"
      >
        {doc.kind === "image" ? <ImageIcon className="size-3.5" /> : <FileText className="size-3.5" />}
        <span className="max-w-[180px] truncate">{doc.name}</span>
        <ExternalLink className="size-3" />
      </a>
    </li>
  );
}
