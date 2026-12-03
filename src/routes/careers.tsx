import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness } from "lucide-react";
import { ShopFooter, ShopHeader } from "@/components/ShopChrome";
import { Button } from "@/components/ui/button";
import { DEFAULT_JOB_OPTIONS, jobsStore, type Job } from "@/lib/store";

export const Route = createFileRoute("/careers")({
  head: () => ({
    meta: [
      { title: "Careers & Remote Work — Remote Sphere Group" },
      { name: "description", content: "Explore work application options and remote opportunity information from Remote Sphere Group." },
      { property: "og:title", content: "Careers & Remote Work — Remote Sphere Group" },
      { property: "og:description", content: "Review remote work application options and apply through Remote Sphere Group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CareersPage,
});

function CareersPage() {
  const [roles, setRoles] = useState<Job[]>([]);

  useEffect(() => {
    const sync = () => {
      const roleMap = new Map<string, Job>(
        DEFAULT_JOB_OPTIONS.map((role) => [role.id, {
          id: role.id,
          title: role.title,
          blurb: "Review the role details and share your experience in an application.",
          type: "Application option",
        }]),
      );
      jobsStore.list().forEach((job) => roleMap.set(job.id, job));
      setRoles(Array.from(roleMap.values()));
    };
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ShopHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:py-16">
        <section className="border-b border-border pb-10 sm:pb-14">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-accent">Careers</p>
          <h1 className="max-w-4xl text-3xl font-bold leading-tight sm:text-5xl">Explore remote work opportunities.</h1>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Remote Sphere Group connects applicants with remote and flexible work options. Review the application categories below, then share your experience and interests through the application form.
          </p>
          <Button asChild size="lg" className="mt-6 font-bold">
            <Link to="/apply" search={{ role: undefined }}>Start an application <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </section>

        <section className="py-10 sm:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">Application options</p>
              <h2 className="text-2xl font-bold sm:text-3xl">Choose a work area</h2>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">Options and availability may change. The application form explains what information is needed.</p>
          </div>

          {roles.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {roles.map((role) => (
                <article key={role.id} className="flex h-full flex-col border border-border bg-surface p-5 sm:p-6">
                  <span className="mb-4 grid size-10 place-items-center border border-border bg-background text-accent">
                    <BriefcaseBusiness className="size-5" aria-hidden="true" />
                  </span>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{role.type || "Application option"}</p>
                  <h3 className="mt-2 text-lg font-bold">{role.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{role.blurb || "Review the role details and share your experience in an application."}</p>
                  <Button asChild variant="link" className="mt-4 w-fit justify-start px-0 font-bold text-accent">
                    <Link to="/apply" search={{ role: role.id }}>Apply for this option <ArrowRight aria-hidden="true" /></Link>
                  </Button>
                </article>
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-border px-6 py-12 text-center">
              <p className="font-semibold">No application options are listed right now.</p>
              <p className="mt-1 text-sm text-muted-foreground">Please check back later.</p>
            </div>
          )}
        </section>

        <section className="border-t border-border pt-8">
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Submitting an application does not guarantee employment, an interview, income, or placement. Please review the application terms and privacy information before sending your details.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild variant="outline"><Link to="/terms">Terms & Conditions</Link></Button>
            <Button asChild variant="outline"><Link to="/privacy-policy">Privacy Policy</Link></Button>
          </div>
        </section>
      </main>
      <ShopFooter />
    </div>
  );
}