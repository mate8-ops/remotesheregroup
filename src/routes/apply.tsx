import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Country, State } from "country-state-city";
import { applicationsStore, jobsStore, DEFAULT_JOB_OPTIONS, type Job, type AppDocument } from "@/lib/store";
import { MultiDocPicker } from "@/components/MultiDocPicker";
import { useAuth } from "@/lib/auth";
import logoMark from "@/assets/logo-remotesphere.png";

export const Route = createFileRoute("/apply")({
  validateSearch: (search: Record<string, unknown>) => ({
    role: typeof search.role === "string" ? search.role : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Apply — Remote Sphere Group" },
      { name: "description", content: "Apply for a verified remote role with Remote Sphere Group." },
    ],
  }),
  component: ApplyPage,
});

type FormState = {
  // Personal
  name: string;
  email: string;
  phone: string;
  city: string;
  countryCode: string;
  stateCode: string;
  cityState: string;
  country: string;
  // Position
  roleId: string;
  workSchedule: string;
  startDate: string;
  desiredSalary: string;
  // Experience
  hasRemoteExperience: string;
  recentEmployer: string;
  jobTitle: string;
  yearsExperience: string;
  relevantSkills: string;
  // Additional
  message: string;
  hasInternetAndComputer: string;
  legallyAuthorized: string;
  // Documents
  resumeName: string;
  idType: string;
  idFrontName: string;
  idBackName: string;
  // Agreements
  agreedNoGuarantee: boolean;
  agreedAccurate: boolean;
};

const INITIAL: FormState = {
  name: "", email: "", phone: "", city: "", countryCode: "", stateCode: "", cityState: "", country: "",
  roleId: "", workSchedule: "", startDate: "", desiredSalary: "",
  hasRemoteExperience: "", recentEmployer: "", jobTitle: "", yearsExperience: "", relevantSkills: "",
  message: "", hasInternetAndComputer: "", legallyAuthorized: "",
  resumeName: "", idType: "", idFrontName: "", idBackName: "",
  agreedNoGuarantee: false, agreedAccurate: false,
};

const STEPS = [
  { n: 1, label: "Personal" },
  { n: 2, label: "Position" },
  { n: 3, label: "Experience" },
  { n: 4, label: "Additional" },
  { n: 5, label: "Documents" },
  { n: 6, label: "Review" },
] as const;

type StepNum = 1 | 2 | 3 | 4 | 5 | 6;

function ApplyPage() {
  const { role } = Route.useSearch();
  const { user } = useAuth();
  const [custom, setCustom] = useState<Job[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [step, setStep] = useState<StepNum>(1);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [docs, setDocs] = useState<AppDocument[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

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

  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(
    () => (form.countryCode ? State.getStatesOfCountry(form.countryCode) : []),
    [form.countryCode],
  );

  const stepValid: Record<StepNum, boolean> = {
    1: !!(form.name.trim() && form.email.trim() && form.phone.trim() && form.city.trim() && form.countryCode),
    2: !!(form.roleId && form.workSchedule && form.startDate),
    3: !!(form.hasRemoteExperience && form.yearsExperience),
    4: !!(form.message.trim() && form.hasInternetAndComputer && form.legallyAuthorized),
    5: docs.length > 0,
    6: form.agreedNoGuarantee && form.agreedAccurate,
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stepValid[6] || submitting) return;
    const selected = allRoles.find((r) => r.id === form.roleId);
    if (!selected) return;
    setSubmitting(true);
    setSubmitErr(null);
    try {
      await applicationsStore.add({
        userId: user?.id ?? null,
        roleId: selected.id,
        roleTitle: selected.title,
        name: form.name.trim().slice(0, 100),
        email: form.email.trim().slice(0, 255),
        phone: form.phone.trim().slice(0, 30),
        message: form.message.trim().slice(0, 2000),
        cityState: [form.city.trim(), form.cityState.trim()].filter(Boolean).join(", ").slice(0, 100),
        country: form.country.trim().slice(0, 100),
        workSchedule: form.workSchedule,
        startDate: form.startDate,
        desiredSalary: form.desiredSalary.trim().slice(0, 60),
        hasRemoteExperience: form.hasRemoteExperience,
        recentEmployer: form.recentEmployer.trim().slice(0, 120),
        jobTitle: form.jobTitle.trim().slice(0, 120),
        yearsExperience: form.yearsExperience,
        relevantSkills: form.relevantSkills.trim().slice(0, 500),
        hasInternetAndComputer: form.hasInternetAndComputer,
        legallyAuthorized: form.legallyAuthorized,
        agreedNoGuarantee: form.agreedNoGuarantee,
        agreedAccurate: form.agreedAccurate,
        documents: docs,
      });
      setSubmitted(true);
    } catch (err: any) {
      setSubmitErr(err?.message ?? "Could not submit application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const goNext = () => stepValid[step] && setStep((s) => Math.min(6, (s + 1) as StepNum) as StepNum);
  const goBack = () => setStep((s) => Math.max(1, (s - 1) as StepNum) as StepNum);

  return (
    <div className="min-h-screen text-foreground bg-[radial-gradient(ellipse_at_top,hsl(var(--accent)/0.12),transparent_55%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--surface)))]">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center" aria-label="Remote Sphere Group home"><img src={logoMark} alt="Remote Sphere Group logo" width={64} height={64} className="size-16 object-contain" /></Link>
          <div className="flex items-center gap-5 text-sm font-medium">
            <Link to="/shop" className="hover:text-accent hidden sm:inline">Shop</Link>
            <Link to="/" className="hover:text-accent">← Back home</Link>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-14">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-3">Careers</p>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-3">
            Remote Job <span className="text-accent">Application</span>
          </h1>
          <p className="text-muted-foreground">A few quick steps — most candidates finish in under 5 minutes.</p>
        </div>

        {submitted ? (
          <Success name={form.name} email={form.email} />
        ) : (
          <>
            <Stepper current={step} />

            <form
              name="rs-application"
              autoComplete="on"
              onSubmit={onSubmit}
              className="bg-surface/90 backdrop-blur border border-border rounded-3xl p-6 md:p-10 shadow-sm"
            >
              {step === 1 && (
                <Section title="Personal Information" desc="Tell us how to reach you.">
                  <Field label="Full Name" required>
                    <input required name="name" autoComplete="name" className="apply-input" maxLength={100} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Jane Doe" />
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="Email Address" required>
                      <input required type="email" name="email" autoComplete="email" className="apply-input" maxLength={255} value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@example.com" />
                    </Field>
                    <Field label="Phone Number" required>
                      <input required type="tel" name="tel" autoComplete="tel" className="apply-input" maxLength={30} value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+1 (555) 123-4567" />
                    </Field>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="Country of Residence" required>
                      <select
                        required
                        name="country"
                        autoComplete="country-name"
                        className="apply-input"
                        value={form.countryCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          const c = countries.find((x) => x.isoCode === code);
                          setForm((f) => ({
                            ...f,
                            countryCode: code,
                            country: c?.name || "",
                            stateCode: "",
                            cityState: "",
                          }));
                        }}
                      >
                        <option value="">Select country…</option>
                        {countries.map((c) => (
                          <option key={c.isoCode} value={c.isoCode}>
                            {c.flag} {c.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="State / Region" required={states.length > 0}>
                      {states.length > 0 ? (
                        <select
                          required
                          name="state"
                          autoComplete="address-level1"
                          className="apply-input"
                          value={form.stateCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            const s = states.find((x) => x.isoCode === code);
                            setForm((f) => ({
                              ...f,
                              stateCode: code,
                              cityState: s?.name || "",
                            }));
                          }}
                          disabled={!form.countryCode}
                        >
                          <option value="">{form.countryCode ? "Select state…" : "Select country first"}</option>
                          {states.map((s) => (
                            <option key={s.isoCode} value={s.isoCode}>{s.name}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          name="state"
                          autoComplete="address-level1"
                          className="apply-input"
                          maxLength={100}
                          value={form.cityState}
                          onChange={(e) => update("cityState", e.target.value)}
                          placeholder={form.countryCode ? "Region (optional)" : "Select country first"}
                          disabled={!form.countryCode}
                        />
                      )}
                    </Field>
                  </div>
                  <Field label="City" required>
                    <input
                      required
                      name="city"
                      autoComplete="address-level2"
                      className="apply-input"
                      maxLength={100}
                      value={form.city}
                      onChange={(e) => update("city", e.target.value)}
                      placeholder="e.g. Charlotte"
                    />
                  </Field>
                </Section>
              )}

              {step === 2 && (
                <Section title="Position Information" desc="Help us match you to the right opportunity.">
                  <Field label="Position Applying For" required>
                    <select required className="apply-input" value={form.roleId} onChange={(e) => update("roleId", e.target.value)}>
                      <option value="">Select a role…</option>
                      {allRoles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                    </select>
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="Preferred Work Schedule" required>
                      <select required className="apply-input" value={form.workSchedule} onChange={(e) => update("workSchedule", e.target.value)}>
                        <option value="">Select…</option>
                        <option>Full-time</option>
                        <option>Part-time</option>
                        <option>Flexible</option>
                        <option>Weekends only</option>
                      </select>
                    </Field>
                    <Field label="Available Start Date" required>
                      <input required type="date" className="apply-input" value={form.startDate} onChange={(e) => update("startDate", e.target.value)} />
                    </Field>
                  </div>
                  <Field label="Desired Salary (Optional)">
                    <input className="apply-input" maxLength={60} value={form.desiredSalary} onChange={(e) => update("desiredSalary", e.target.value)} placeholder="e.g. $45,000 / year or $20/hr" />
                  </Field>
                </Section>
              )}

              {step === 3 && (
                <Section title="Work Experience" desc="A snapshot of your background.">
                  <Field label="Previous Remote Work Experience" required>
                    <div className="flex gap-3">
                      {["Yes", "No"].map((v) => (
                        <Pill key={v} active={form.hasRemoteExperience === v} onClick={() => update("hasRemoteExperience", v)}>{v}</Pill>
                      ))}
                    </div>
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="Most Recent Employer">
                      <input className="apply-input" maxLength={120} value={form.recentEmployer} onChange={(e) => update("recentEmployer", e.target.value)} />
                    </Field>
                    <Field label="Job Title">
                      <input className="apply-input" maxLength={120} value={form.jobTitle} onChange={(e) => update("jobTitle", e.target.value)} />
                    </Field>
                  </div>
                  <Field label="Years of Experience" required>
                    <select required className="apply-input" value={form.yearsExperience} onChange={(e) => update("yearsExperience", e.target.value)}>
                      <option value="">Select…</option>
                      <option>Less than 1 year</option>
                      <option>1–2 years</option>
                      <option>3–5 years</option>
                      <option>5–10 years</option>
                      <option>10+ years</option>
                    </select>
                  </Field>
                  <Field label="Relevant Skills">
                    <textarea className="apply-input resize-none" rows={3} maxLength={500} value={form.relevantSkills} onChange={(e) => update("relevantSkills", e.target.value)} placeholder="e.g. customer support, live chat, CRM tools, typing 60+ wpm…" />
                  </Field>
                </Section>
              )}

              {step === 4 && (
                <Section title="Additional Information" desc="A few quick questions.">
                  <Field label="Why are you interested in this opportunity?" required>
                    <textarea required className="apply-input resize-none" rows={5} maxLength={2000} value={form.message} onChange={(e) => update("message", e.target.value)} placeholder="Tell us what excites you about this role…" />
                    <p className="text-xs text-muted-foreground text-right mt-1">{form.message.length} / 2000</p>
                  </Field>
                  <Field label="Do you have reliable internet access and a personal computer?" required>
                    <div className="flex gap-3">
                      {["Yes", "No"].map((v) => (
                        <Pill key={v} active={form.hasInternetAndComputer === v} onClick={() => update("hasInternetAndComputer", v)}>{v}</Pill>
                      ))}
                    </div>
                  </Field>
                  <Field label="Are you legally authorized to work in your country?" required>
                    <div className="flex gap-3">
                      {["Yes", "No"].map((v) => (
                        <Pill key={v} active={form.legallyAuthorized === v} onClick={() => update("legallyAuthorized", v)}>{v}</Pill>
                      ))}
                    </div>
                  </Field>
                </Section>
              )}

              {step === 5 && (
                <Section title="Document Uploads" desc="Attach your resume and (optionally) ID.">
                  <Field label="Resume / CV" required>
                    <FileInput
                      accept=".pdf,.doc,.docx"
                      value={form.resumeName}
                      onChange={(name) => update("resumeName", name)}
                      hint="PDF, DOC or DOCX"
                    />
                  </Field>
                  <Field label="Government-issued ID Type (Optional)">
                    <select
                      className="apply-input"
                      value={form.idType}
                      onChange={(e) => update("idType", e.target.value)}
                    >
                      <option value="">Select document type…</option>
                      <option value="Passport">Passport</option>
                      <option value="Driver's License">Driver's License</option>
                      <option value="National ID Card">National ID Card</option>
                      <option value="Residence Permit">Residence Permit</option>
                      <option value="Other">Other government-issued ID</option>
                    </select>
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <Field label="ID — Front">
                      <FileInput
                        accept="image/*,.pdf"
                        value={form.idFrontName}
                        onChange={(name) => update("idFrontName", name)}
                        hint="Image or PDF"
                      />
                    </Field>
                    <Field label="ID — Back">
                      <FileInput
                        accept="image/*,.pdf"
                        value={form.idBackName}
                        onChange={(name) => update("idBackName", name)}
                        hint="Image or PDF"
                      />
                    </Field>
                  </div>
                  <p className="text-xs text-muted-foreground bg-background border border-border rounded-xl p-3">
                    Note: file metadata is recorded with your application. Our team will follow up by email to collect the full document securely.
                  </p>
                </Section>
              )}

              {step === 6 && (
                <Section title="Review & Agreement" desc="Confirm and submit.">
                  <ul className="text-sm bg-background border border-border rounded-xl divide-y divide-border">
                    <Row k="Name" v={form.name} />
                    <Row k="Email" v={form.email} />
                    <Row k="Phone" v={form.phone} />
                    <Row k="Location" v={[form.city, form.cityState, form.country].filter(Boolean).join(", ")} />
                    <Row k="Position" v={allRoles.find((r) => r.id === form.roleId)?.title || "—"} />
                    <Row k="Schedule" v={form.workSchedule} />
                    <Row k="Start date" v={form.startDate} />
                    <Row k="Years experience" v={form.yearsExperience} />
                    <Row k="Resume" v={form.resumeName || "—"} />
                  </ul>

                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" className="mt-1 size-4 accent-[hsl(var(--accent))]" checked={form.agreedNoGuarantee} onChange={(e) => update("agreedNoGuarantee", e.target.checked)} />
                    <span className="text-sm">I understand that submitting this application does not guarantee employment, interviews, job placement, or future earnings.</span>
                  </label>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" className="mt-1 size-4 accent-[hsl(var(--accent))]" checked={form.agreedAccurate} onChange={(e) => update("agreedAccurate", e.target.checked)} />
                    <span className="text-sm">I confirm that the information provided is accurate and complete to the best of my knowledge.</span>
                  </label>
                </Section>
              )}

              {/* Nav */}
              <div className="flex flex-wrap justify-between gap-3 pt-8 mt-6 border-t border-border">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={step === 1}
                  className="px-6 py-3 rounded-xl border border-border bg-background font-bold text-sm hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  ← Back
                </button>
                {step < 6 ? (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={!stepValid[step]}
                    className="px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Continue →
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!stepValid[6]}
                    className="px-8 py-3 rounded-xl bg-accent text-accent-foreground font-bold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Submit Application
                  </button>
                )}
              </div>

              <p className="text-xs text-muted-foreground mt-6">
                By submitting, you agree to our{" "}
                <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link> and{" "}
                <Link to="/privacy-policy" className="underline hover:text-accent">Privacy Policy</Link>.
              </p>
            </form>
          </>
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
        .apply-stepper { scrollbar-width: none; -ms-overflow-style: none; }
        .apply-stepper::-webkit-scrollbar { display: none; width: 0; height: 0; }
      `}</style>
    </div>
  );
}

function Stepper({ current }: { current: StepNum }) {
  return (
    <ol className="apply-stepper flex items-center justify-between gap-2 mb-6 overflow-x-auto pb-2">
      {STEPS.map((s, i) => {
        const done = current > s.n;
        const active = current === s.n;
        return (
          <li key={s.n} className="flex items-center gap-2 flex-shrink-0">
            <span
              className={`size-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                done
                  ? "bg-accent text-accent-foreground border-accent"
                  : active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border"
              }`}
            >
              {done ? "✓" : s.n}
            </span>
            <span className={`text-xs font-semibold hidden md:inline ${active ? "text-foreground" : "text-muted-foreground"}`}>
              {s.label}
            </span>
            {i < STEPS.length - 1 && <span className="w-6 md:w-10 h-px bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {desc && <p className="text-sm text-muted-foreground mt-1">{desc}</p>}
      </div>
      {children}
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

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-5 py-2.5 rounded-full text-sm font-bold border transition ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-background text-foreground border-border hover:border-accent"
      }`}
    >
      {children}
    </button>
  );
}

function FileInput({
  accept,
  value,
  onChange,
  hint,
}: {
  accept: string;
  value: string;
  onChange: (name: string) => void;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <label className="cursor-pointer px-4 py-2.5 rounded-xl border border-border bg-background hover:bg-muted text-sm font-semibold">
        Choose file
        <input
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => onChange(e.target.files?.[0]?.name || "")}
        />
      </label>
      <span className="text-sm text-muted-foreground truncate flex-1">
        {value || (hint ? `No file chosen · ${hint}` : "No file chosen")}
      </span>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-4 px-4 py-2.5">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-semibold text-right truncate">{v || "—"}</span>
    </li>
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
        <Link to="/shop" className="px-5 py-2.5 rounded-xl border border-border bg-surface font-bold text-sm hover:bg-muted">
          Visit the shop
        </Link>
      </div>
    </div>
  );
}
