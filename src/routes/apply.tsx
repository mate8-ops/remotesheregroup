import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { applicationsStore, jobsStore, DEFAULT_JOB_OPTIONS, type Job } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import logoMark from "@/assets/logo-remotesphere.png";
import { HumanCaptcha } from "@/components/HumanCaptcha";
import { useServerFn } from "@tanstack/react-start";
import { notifyApplicationSubmitted } from "@/lib/application-alerts.functions";

export const Route = createFileRoute("/apply")({
  validateSearch: (search: Record<string, unknown>) => ({
    role: typeof search.role === "string" ? search.role : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Apply — Remote Sphere Group" },
      { name: "description", content: "Apply for a verified remote role with Remote Sphere Group." },
      { property: "og:title", content: "Apply — Remote Sphere Group" },
      { property: "og:description", content: "Submit an application for a remote work option listed by Remote Sphere Group." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApplyPage,
});

type FormState = {
  firstName: string;
  email: string;
  phone: string;
  address: string;
  roleId: string;
  currentCompany: string;
  reason: string;
};

const INITIAL: FormState = {
  firstName: "",
  email: "",
  phone: "",
  address: "",
  roleId: "",
  currentCompany: "",
  reason: "",
};

function ApplyPage() {
  const { role } = Route.useSearch();
  const { user } = useAuth();
  const [custom, setCustom] = useState<Job[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [captchaOk, setCaptchaOk] = useState(false);
  const notifyAdmin = useServerFn(notifyApplicationSubmitted);

  useEffect(() => {
    const sync = () => setCustom(jobsStore.list());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const allRoles = useMemo(
    () => [...custom.map((j) => ({ id: j.id, title: j.title })), ...DEFAULT_JOB_OPTIONS],
    [custom],
  );

  useEffect(() => {
    if (role && allRoles.some((r) => r.id === role)) {
      setForm((f) => (f.roleId ? f : { ...f, roleId: role }));
    }
  }, [role, allRoles]);

  const update = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const valid =
    !!form.firstName.trim() &&
    !!form.email.trim() &&
    !!form.phone.trim() &&
    !!form.address.trim() &&
    !!form.roleId &&
    !!form.reason.trim();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || submitting) return;
    if (!captchaOk) { setSubmitErr("Please complete the human verification."); return; }
    const selected = allRoles.find((r) => r.id === form.roleId);
    if (!selected) return;
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const applicationId = await applicationsStore.add({
        userId: user?.id ?? null,
        roleId: selected.id,
        roleTitle: selected.title,
        name: form.firstName.trim().slice(0, 100),
        email: form.email.trim().slice(0, 255),
        phone: form.phone.trim().slice(0, 30),
        message: form.reason.trim().slice(0, 2000),
        cityState: form.address.trim().slice(0, 200),
        country: "",
        workSchedule: "",
        startDate: "",
        desiredSalary: "",
        hasRemoteExperience: "",
        recentEmployer: form.currentCompany.trim().slice(0, 120),
        jobTitle: "",
        yearsExperience: "",
        relevantSkills: "",
        hasInternetAndComputer: "",
        legallyAuthorized: "",
        agreedNoGuarantee: true,
        agreedAccurate: true,
        documents: [],
      });
      void notifyAdmin({ data: { applicationId } }).catch(() => undefined);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitErr(err?.message ?? "Could not submit application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-foreground bg-[radial-gradient(ellipse_at_top,hsl(var(--accent)/0.12),transparent_55%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--surface)))]">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center" aria-label="Remote Sphere Group home">
            <img src={logoMark} alt="Remote Sphere Group logo" width={64} height={64} className="size-16 object-contain" />
          </Link>
          <div className="flex items-center gap-5 text-sm font-medium">
            <Link to="/shop" search={{ cat: undefined }} className="hover:text-accent hidden sm:inline">Shop</Link>
            <Link to="/" className="hover:text-accent">← Back home</Link>
          </div>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-6 py-14">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-3">Careers</p>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-3">
            Remote Job <span className="text-accent">Application</span>
          </h1>
          <p className="text-muted-foreground">A short form — takes less than 2 minutes.</p>
        </div>

        {submitted ? (
          <Success name={form.firstName} email={form.email} />
        ) : (
          <form
            name="rs-application"
            autoComplete="on"
            onSubmit={onSubmit}
            className="bg-surface/90 backdrop-blur border border-border rounded-3xl p-6 md:p-10 shadow-sm space-y-5"
          >
            <Field label="First name" required>
              <input
                required
                name="given-name"
                autoComplete="given-name"
                className="apply-input"
                maxLength={100}
                value={form.firstName}
                onChange={(e) => update("firstName", e.target.value)}
                placeholder="Jane"
              />
            </Field>

            <Field label="Email address" required>
              <input
                required
                type="email"
                name="email"
                autoComplete="email"
                className="apply-input"
                maxLength={255}
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="you@example.com"
              />
            </Field>

            <Field label="Phone number" required>
              <input
                required
                type="tel"
                name="tel"
                autoComplete="tel"
                className="apply-input"
                maxLength={30}
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="+1 (555) 123-4567"
              />
            </Field>

            <Field label="Address" required>
              <textarea
                required
                className="apply-input resize-none"
                rows={3}
                maxLength={300}
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
                placeholder="Street, city, state, country"
              />
            </Field>

            <Field label="Position you are looking for" required>
              <select
                required
                className="apply-input"
                value={form.roleId}
                onChange={(e) => update("roleId", e.target.value)}
              >
                <option value="">Select a role…</option>
                {allRoles.map((r) => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </select>
            </Field>

            <Field label="Current / previous company (if any)">
              <input
                className="apply-input"
                maxLength={120}
                value={form.currentCompany}
                onChange={(e) => update("currentCompany", e.target.value)}
                placeholder="e.g. Acme Corp"
              />
            </Field>

            <Field label="Short description — why do you need this job?" required>
              <textarea
                required
                className="apply-input resize-none"
                rows={5}
                maxLength={2000}
                value={form.reason}
                onChange={(e) => update("reason", e.target.value)}
                placeholder="Tell us briefly why you want this role…"
              />
              <p className="text-xs text-muted-foreground text-right mt-1">{form.reason.length} / 2000</p>
            </Field>

            <HumanCaptcha verified={captchaOk} onChange={setCaptchaOk} />

            {submitErr && <p className="text-sm text-destructive">{submitErr}</p>}

            <button
              type="submit"
              disabled={!valid || submitting || !captchaOk}
              className="w-full px-8 py-3 rounded-xl bg-accent text-accent-foreground font-bold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? "Submitting…" : "Submit application"}
            </button>

            <p className="text-xs text-muted-foreground">
              By submitting, you agree to our{" "}
              <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link> and{" "}
              <Link to="/privacy-policy" className="underline hover:text-accent">Privacy Policy</Link>.
            </p>
          </form>
        )}
      </main>

      <style>{`
        .apply-input {
          width: 100%;
          padding: 0.875rem 1rem;
          border-radius: 0.875rem;
          background: hsl(var(--background));
          border: 1px solid hsl(var(--border));
          outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .apply-input:focus {
          border-color: hsl(var(--accent));
          box-shadow: 0 0 0 3px hsl(var(--accent) / 0.18);
        }
      `}</style>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </span>
      {children}
    </label>
  );
}

function Success({ name, email }: { name: string; email: string }) {
  return (
    <div className="bg-surface/90 backdrop-blur border border-accent/30 rounded-3xl p-10 text-center">
      <div className="size-16 mx-auto rounded-full bg-accent/10 flex items-center justify-center mb-5">
        <svg viewBox="0 0 24 24" className="size-8 text-accent" fill="none" stroke="currentColor" strokeWidth="3">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <h2 className="text-2xl font-bold mb-2">Application received</h2>
      <p className="text-muted-foreground mb-8">
        Thanks {name.split(" ")[0] || "for applying"} — we'll be in touch at{" "}
        <span className="text-foreground font-semibold">{email}</span> shortly.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <Link to="/" className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90">
          Back to homepage
        </Link>
        <Link to="/shop" search={{ cat: undefined }} className="px-5 py-2.5 rounded-xl border border-border bg-surface font-bold text-sm hover:bg-muted">
          Visit the shop
        </Link>
      </div>
    </div>
  );
}
