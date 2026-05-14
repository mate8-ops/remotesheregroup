import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { applicationsStore, jobsStore, DEFAULT_JOB_OPTIONS, type Job } from "@/lib/store";

export const Route = createFileRoute("/apply")({
  validateSearch: (search: Record<string, unknown>) => ({
    role: typeof search.role === "string" ? search.role : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Apply — RemoteSpheregroup" },
      { name: "description", content: "Apply for a verified remote customer service role with RemoteSpheregroup." },
    ],
  }),
  component: ApplyPage,
});

const PERKS = [
  { title: "Fully remote", desc: "Work from anywhere with a stable internet connection." },
  { title: "Verified roles", desc: "Every listing is screened by our partnerships team." },
  { title: "Fast review", desc: "Most applicants hear back within 3–5 business days." },
];

function ApplyPage() {
  const { role } = Route.useSearch();
  const [custom, setCustom] = useState<Job[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    roleId: "",
    message: "",
  });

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

  const step1Valid = form.name.trim() && form.email.trim() && form.phone.trim() && form.roleId;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selected = allRoles.find((r) => r.id === form.roleId);
    if (!selected) return;
    applicationsStore.add({
      roleId: selected.id,
      roleTitle: selected.title,
      name: form.name.trim().slice(0, 100),
      email: form.email.trim().slice(0, 255),
      phone: form.phone.trim().slice(0, 30),
      message: form.message.trim().slice(0, 2000),
    });
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="font-display text-2xl font-bold italic tracking-tight">REMOTESPHERE</Link>
          <div className="flex items-center gap-5 text-sm font-medium">
            <Link to="/shop" className="hover:text-accent hidden sm:inline">Shop</Link>
            <Link to="/" className="hover:text-accent">← Back home</Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-14 grid lg:grid-cols-[1fr_1.2fr] gap-12">
        {/* Left — pitch */}
        <aside className="lg:sticky lg:top-28 self-start space-y-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-4">Careers</p>
            <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-4">
              Apply for a verified <span className="text-accent">remote role</span>.
            </h1>
            <p className="text-muted-foreground leading-relaxed">
              Tell us a bit about yourself and the role you're interested in. Our partnerships team
              reviews every application personally.
            </p>
          </div>

          <ul className="space-y-4">
            {PERKS.map((p, i) => (
              <li key={p.title} className="flex gap-4">
                <span className="size-9 shrink-0 rounded-full bg-accent/10 text-accent font-bold flex items-center justify-center text-sm">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold">{p.title}</p>
                  <p className="text-sm text-muted-foreground">{p.desc}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="bg-surface border border-border rounded-2xl p-5 text-sm">
            <p className="font-semibold mb-1">Need help?</p>
            <p className="text-muted-foreground">
              Email{" "}
              <a className="text-accent underline" href="mailto:support@remotespheregroups.com">
                support@remotespheregroups.com
              </a>{" "}
              and we'll guide you through the process.
            </p>
          </div>
        </aside>

        {/* Right — form */}
        <section>
          {submitted ? (
            <div className="bg-surface border border-accent/30 rounded-3xl p-10 text-center">
              <div className="size-16 mx-auto rounded-full bg-accent/10 flex items-center justify-center mb-5">
                <svg viewBox="0 0 24 24" className="size-8 text-accent" fill="none" stroke="currentColor" strokeWidth="3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold mb-2">Application received</h2>
              <p className="text-muted-foreground mb-8">
                Thanks {form.name.split(" ")[0] || "for applying"} — we'll be in touch at{" "}
                <span className="text-foreground font-semibold">{form.email}</span> shortly.
              </p>
              <div className="flex flex-wrap gap-3 justify-center">
                <Link to="/" className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90">
                  Back to homepage
                </Link>
                <Link to="/shop" className="px-5 py-2.5 rounded-xl border border-border bg-surface font-bold text-sm hover:bg-muted">
                  Visit the shop
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              className="bg-surface border border-border rounded-3xl p-6 md:p-10 shadow-sm"
            >
              {/* Step indicator */}
              <div className="flex items-center gap-3 mb-8">
                <StepDot index={1} active={step === 1} done={step > 1} label="Your details" />
                <span className="flex-1 h-px bg-border" />
                <StepDot index={2} active={step === 2} done={false} label="Cover letter" />
              </div>

              {step === 1 ? (
                <div className="space-y-5">
                  <Field label="Full name" required>
                    <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="apply-input" placeholder="Jane Doe" />
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="Email" required>
                      <input required type="email" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="apply-input" placeholder="you@example.com" />
                    </Field>
                    <Field label="Phone" required>
                      <input required type="tel" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="apply-input" placeholder="+1 (555) 123-4567" />
                    </Field>
                  </div>
                  <Field label="Role you're applying for" required>
                    <select required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className="apply-input">
                      <option value="">Select a role…</option>
                      {allRoles.map((r) => (
                        <option key={r.id} value={r.id}>{r.title}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={!step1Valid}
                      onClick={() => setStep(2)}
                      className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Continue →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <Field label="Cover letter / message">
                    <textarea
                      maxLength={2000}
                      rows={8}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="apply-input resize-none"
                      placeholder="Tell us about your experience, availability, and why this role excites you…"
                    />
                  </Field>
                  <p className="text-xs text-muted-foreground text-right">{form.message.length} / 2000</p>
                  <div className="flex flex-wrap justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-6 py-3 rounded-xl border border-border bg-background font-bold text-sm hover:bg-muted"
                    >
                      ← Back
                    </button>
                    <button type="submit" className="px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90">
                      Submit application
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground mt-8 pt-6 border-t border-border">
                By submitting, you agree to our{" "}
                <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link> and{" "}
                <Link to="/privacy-policy" className="underline hover:text-accent">Privacy Policy</Link>.
                RemoteSpheregroup, Inc. does not guarantee employment, hiring outcomes, or income.
              </p>
            </form>
          )}
        </section>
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

function StepDot({ index, active, done, label }: { index: number; active: boolean; done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`size-8 rounded-full flex items-center justify-center text-xs font-bold border ${
          done
            ? "bg-accent text-accent-foreground border-accent"
            : active
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-background text-muted-foreground border-border"
        }`}
      >
        {done ? "✓" : index}
      </span>
      <span className={`text-xs font-semibold hidden sm:inline ${active ? "text-foreground" : "text-muted-foreground"}`}>
        {label}
      </span>
    </div>
  );
}
