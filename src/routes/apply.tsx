import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { applicationsStore, jobsStore, DEFAULT_JOB_OPTIONS, type Job } from "@/lib/store";

export const Route = createFileRoute("/apply")({
  validateSearch: (search: Record<string, unknown>) => ({
    role: typeof search.role === "string" ? search.role : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Apply — Remotepathgroup" },
      { name: "description", content: "Apply for a verified remote customer service role with Remotepathgroup." },
    ],
  }),
  component: ApplyPage,
});

function ApplyPage() {
  const { role } = Route.useSearch();
  const [custom, setCustom] = useState<Job[]>([]);
  const [submitted, setSubmitted] = useState(false);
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
          <Link to="/" className="font-display text-2xl font-bold italic tracking-tight">REMOTEPATH</Link>
          <Link to="/" className="text-sm font-medium hover:text-accent">← Back home</Link>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-6 py-16">
        <header className="mb-10">
          <h1 className="text-4xl font-bold mb-3">Apply for a role</h1>
          <p className="text-muted-foreground">
            Submit your application below. Our team reviews every submission and follows up by email.
          </p>
        </header>

        {submitted ? (
          <div className="bg-surface border border-accent/30 rounded-2xl p-8 text-center">
            <p className="text-lg font-bold text-accent mb-2">Application received</p>
            <p className="text-sm text-muted-foreground mb-6">Thanks — we'll be in touch shortly.</p>
            <Link to="/" className="text-sm underline hover:text-accent">Back to homepage</Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="bg-surface border border-border rounded-2xl p-6 md:p-8 space-y-5">
            <Field label="Full name" required>
              <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
            </Field>
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="Email" required>
                <input required type="email" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
              </Field>
              <Field label="Phone" required>
                <input required type="tel" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
              </Field>
            </div>
            <Field label="Role" required>
              <select required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className="input">
                <option value="">Select a role…</option>
                {allRoles.map((r) => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </select>
            </Field>
            <Field label="Cover letter / message">
              <textarea maxLength={2000} rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input resize-none" />
            </Field>
            <button type="submit" className="w-full bg-primary text-primary-foreground py-4 rounded-xl font-bold hover:opacity-90">
              Submit application
            </button>
            <p className="text-xs text-muted-foreground">
              Remotepathgroup, Inc. does not guarantee employment, hiring outcomes, or income. See{" "}
              <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link>.
            </p>
          </form>
        )}
      </main>

      <style>{`.input{width:100%;padding:0.75rem 1rem;border-radius:0.75rem;background:hsl(var(--background));border:1px solid hsl(var(--border));outline:none}.input:focus{border-color:hsl(var(--accent));box-shadow:0 0 0 2px hsl(var(--accent)/0.2)}`}</style>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">{label}{required && <span className="text-destructive"> *</span>}</span>
      {children}
    </label>
  );
}
