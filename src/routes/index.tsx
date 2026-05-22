import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import heroImg from "@/assets/hero-agent.jpg";
import logoMark from "@/assets/logo-remotesphere.png";
import jobChat from "@/assets/job-chat.jpg";
import jobOrder from "@/assets/job-order.jpg";
import jobHeadset from "@/assets/job-headset.jpg";
import { jobsStore, type Job } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Remote Sphere Group — Work From Home Customer Service Jobs" },
      {
        name: "description",
        content:
          "Discover verified work-from-home customer service positions. Apply for live chat, order processing, and moderation roles with Remote Sphere Group.",
      },
      { property: "og:title", content: "Remote Sphere Group — Remote Customer Service Careers" },
      {
        property: "og:description",
        content: "Verified remote customer service jobs. Apply today.",
      },
    ],
  }),
  component: Home,
});

const NAV = [
  { label: "Home", href: "/" as const, type: "route" as const },
  { label: "Remote Jobs", href: "#jobs", type: "anchor" as const },
  { label: "Shop", href: "/shop" as const, type: "route" as const },
  { label: "About", href: "#about", type: "anchor" as const },
  { label: "Contact", href: "#contact", type: "anchor" as const },
];

const LEGAL_LINKS = [
  { label: "Privacy Policy", to: "/privacy-policy" as const },
  { label: "Terms & Conditions", to: "/terms" as const },
  { label: "Cookie Policy", to: "/cookie-policy" as const },
  { label: "Refund, Return & Cancellation Policy", to: "/refund-policy" as const },
  { label: "Shipping Policy", to: "/shipping-policy" as const },
];

const DEFAULT_JOBS: Job[] = [
  { id: "d1", title: "Live Chat Agent", blurb: "Provide real-time solutions to customer inquiries from global brands.", image: jobHeadset, type: "Full-time · Remote" },
  { id: "d2", title: "Remote Order Processing", blurb: "Manage logistics and supply chain communications from your home office.", image: jobOrder, type: "Contract · Remote" },
  { id: "d3", title: "Online Chat Moderator", blurb: "Monitor digital communities and ensure safe, healthy user interactions.", image: jobChat, type: "Part-time · Flexible" },
];

function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main>
        <Hero />
        <Jobs />
        <About />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-10">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img src={logoMark} alt="Remote Sphere Group logo" width={36} height={36} className="size-9 object-contain" />
            <span className="font-display text-2xl font-bold italic tracking-tight">REMOTE SPHERE GROUP</span>
          </Link>
          <div className="hidden lg:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            {NAV.map((n) =>
              n.type === "route" ? (
                <Link key={n.label} to={n.href} className="hover:text-accent transition-colors">{n.label}</Link>
              ) : (
                <a key={n.label} href={n.href} className="hover:text-accent transition-colors">{n.label}</a>
              ),
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/shop" className="hidden md:inline-flex bg-accent text-accent-foreground px-4 py-2 rounded-full text-xs font-bold tracking-wider hover:opacity-90">
            SHOP NOW
          </Link>
          <Link to="/apply" className="hidden sm:inline-flex bg-primary text-primary-foreground px-5 py-2.5 rounded-full text-xs font-bold tracking-wider hover:opacity-90">
            APPLY NOW
          </Link>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
              >
                <Menu className="size-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-sm bg-surface border-l border-border overflow-y-auto p-0">
              <div className="p-6 border-b border-border flex items-center gap-2.5">
                <img src={logoMark} alt="Remote Sphere Group logo" width={32} height={32} className="size-8 object-contain" />
                <span className="font-display text-xl font-bold italic">REMOTE SPHERE GROUP</span>
              </div>
              <div className="p-6 space-y-8">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Menu</h3>
                  <ul className="space-y-1">
                    {NAV.map((n) => (
                      <li key={n.label}>
                        {n.type === "route" ? (
                          <Link to={n.href} onClick={() => setOpen(false)} className="block py-2 text-lg font-semibold hover:text-accent transition-colors">{n.label}</Link>
                        ) : (
                          <a href={n.href} onClick={() => setOpen(false)} className="block py-2 text-lg font-semibold hover:text-accent transition-colors">{n.label}</a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Link to="/shop" onClick={() => setOpen(false)} className="text-center bg-accent text-accent-foreground py-3 rounded-xl text-sm font-bold hover:opacity-90">
                    Shop Now
                  </Link>
                  <Link to="/apply" onClick={() => setOpen(false)} className="text-center bg-primary text-primary-foreground py-3 rounded-xl text-sm font-bold hover:opacity-90">
                    Apply Now
                  </Link>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Legal</h3>
                  <ul className="space-y-1">
                    {LEGAL_LINKS.map((l) => (
                      <li key={l.label}>
                        <Link to={l.to} onClick={() => setOpen(false)} className="block py-1.5 text-sm text-muted-foreground hover:text-accent transition-colors">{l.label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section className="relative pt-20 pb-32 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-[1.1fr_1fr] gap-16 items-center">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 mb-6 px-3 py-1.5 rounded-full bg-accent/10 border border-accent/20">
            <span className="size-1.5 rounded-full bg-accent" />
            <span className="text-xs font-semibold text-accent-foreground/80">Hiring now · 48 open roles</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold leading-[1.05] mb-6">
            Discover Work From Home{" "}
            <span className="text-accent">Customer Service</span> Positions
          </h1>
          <p className="text-lg text-muted-foreground mb-10 leading-relaxed max-w-xl">
            Bridge the gap between your career goals and your lifestyle. We connect top talent with
            verified remote opportunities in customer support and digital moderation.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/apply" className="bg-accent text-accent-foreground px-8 py-4 rounded-xl font-bold hover:shadow-xl hover:shadow-accent/20 transition-all">
              View Open Roles
            </Link>
            <Link to="/shop" className="border border-border bg-surface px-8 py-4 rounded-xl font-bold hover:bg-muted transition-all">
              Shop Now
            </Link>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-6 bg-accent/20 rounded-[2rem] blur-3xl -z-10" />
          <img
            src={heroImg}
            alt="Customer service professional working from home"
            width={800}
            height={1024}
            className="rounded-3xl shadow-2xl object-cover w-full h-[520px]"
          />
        </div>
      </div>
    </section>
  );
}

function Jobs() {
  const [custom, setCustom] = useState<Job[]>([]);

  useEffect(() => {
    const sync = () => setCustom(jobsStore.list());
    sync();
    window.addEventListener("rpg:store-update", sync);
    return () => window.removeEventListener("rpg:store-update", sync);
  }, []);

  const all = [...custom, ...DEFAULT_JOBS];

  return (
    <section id="jobs" className="py-24 bg-surface border-y border-border">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-wrap justify-between items-end gap-6 mb-14">
          <div>
            <h2 className="text-4xl font-bold mb-2">Featured Opportunities</h2>
            <p className="text-muted-foreground">Verified employers · Updated 15 minutes ago</p>
          </div>
          <a href="#" className="text-accent font-semibold flex items-center gap-2 group">
            View all 48 roles
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </a>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {all.map((job) => (
            <article key={job.id} className="group bg-background rounded-2xl p-6 border border-border hover:border-accent/40 hover:-translate-y-1 transition-all">
              <div className="w-full aspect-square bg-muted rounded-xl mb-6 overflow-hidden">
                {job.image ? (
                  <img src={job.image} alt={job.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">No image</div>
                )}
              </div>
              <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-2">{job.type}</p>
              <h3 className="text-xl font-bold mb-2">{job.title}</h3>
              <p className="text-muted-foreground text-sm mb-6">{job.blurb}</p>
              <Link to="/apply" search={{ role: job.id }} className="block text-center w-full py-3 bg-surface border border-border rounded-lg font-bold hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors">
                Apply Now
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about" className="py-24 bg-background">
      <div className="max-w-5xl mx-auto px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-accent font-bold mb-4">About Us</p>
        <h2 className="text-4xl md:text-5xl font-bold mb-8 leading-tight">
          Connecting people to <span className="text-accent">remote opportunities</span>.
        </h2>
        <div className="space-y-6 text-lg text-muted-foreground leading-relaxed max-w-3xl">
          <p>
            We connect individuals with remote business opportunities and professional online roles
            across various industries. Our platform is designed to help users discover flexible
            remote positions, business support opportunities, and career resources in a convenient
            and accessible way.
          </p>
          <p>
            We work to provide updated listings, helpful guidance, and professional support
            throughout the application process. While we aim to connect applicants with legitimate
            remote opportunities, submitting an application does not guarantee employment,
            interviews, or job placement.
          </p>
          <p>
            Our mission is to make remote opportunities more accessible while maintaining
            transparency, professionalism, and a positive user experience for everyone using our
            platform.
          </p>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ first: "", last: "", email: "", message: "" });

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <section id="contact" className="py-24">
      <div className="max-w-4xl mx-auto px-6 bg-surface rounded-3xl p-8 md:p-12 shadow-sm border border-border">
        <div className="text-center mb-8">
          <h2 className="text-4xl font-bold mb-3">Reach Out</h2>
          <p className="text-muted-foreground">Our team is here to help you find your next great role.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          <a href="mailto:support@remotespheregroup.com" className="flex items-center gap-3 p-4 rounded-xl bg-background border border-border hover:border-accent transition-colors">
            <span className="size-10 rounded-full bg-accent/10 text-accent grid place-items-center font-bold">@</span>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Email</p>
              <p className="font-semibold truncate">support@remotespheregroup.com</p>
            </div>
          </a>
          <a href="tel:+18005550199" className="flex items-center gap-3 p-4 rounded-xl bg-background border border-border hover:border-accent transition-colors">
            <span className="size-10 rounded-full bg-accent/10 text-accent grid place-items-center font-bold">☏</span>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Phone</p>
              <p className="font-semibold truncate">+1 (800) 555-0199</p>
            </div>
          </a>
        </div>
        {submitted ? (
          <div className="text-center py-12">
            <p className="text-lg font-semibold text-accent">Thanks — we'll be in touch shortly.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid sm:grid-cols-2 gap-5">
            <Field label="First name" name="first" placeholder="Enter your first name" value={form.first} onChange={onChange} required maxLength={100} />
            <Field label="Last name" name="last" placeholder="Enter your last name" value={form.last} onChange={onChange} required maxLength={100} />
            <div className="sm:col-span-2">
              <Field label="Email" name="email" type="email" placeholder="Enter your email" value={form.email} onChange={onChange} required maxLength={255} />
            </div>
            <div className="sm:col-span-2 space-y-2">
              <label className="text-sm font-semibold">Message</label>
              <textarea
                name="message"
                value={form.message}
                onChange={onChange}
                required
                maxLength={1000}
                rows={4}
                placeholder="Your message here..."
                className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all resize-none"
              />
            </div>
            <button type="submit" className="sm:col-span-2 bg-primary text-primary-foreground py-4 rounded-xl font-bold hover:opacity-90 transition-opacity">
              Submit
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Field({
  label, name, type = "text", placeholder, value, onChange, required, maxLength,
}: {
  label: string; name: string; type?: string; placeholder: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; required?: boolean; maxLength?: number;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold">{label}</label>
      <input type={type} name={name} placeholder={placeholder} value={value} onChange={onChange} required={required} maxLength={maxLength}
        className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground pt-20 pb-10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <img src={logoMark} alt="Remote Sphere Group logo" width={36} height={36} className="size-9 object-contain" />
              <span className="font-display text-2xl font-bold italic">REMOTE SPHERE GROUP</span>
            </div>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Empowering professionals to find freedom through verified remote work opportunities.
            </p>
          </div>
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50">Business Info</h4>
            <p className="text-sm text-primary-foreground/80">2206 Sailfish Avenue<br />Pharr, TX 78577<br />United States</p>
            <a href="mailto:support@remotespheregroups.com" className="text-sm text-primary-foreground/80 hover:text-accent block">
              support@remotespheregroups.com
            </a>
            <a href="tel:+17042005713" className="text-sm text-primary-foreground/80 hover:text-accent block">
              1 (704) 200-5713
            </a>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">Resources</h4>
            {[
              { label: "COVID-19 Resources", to: "/covid-19-resources" as const },
              { label: "Job Posting Rules", to: "/job-posting-rules" as const },
              { label: "Corporate Responsibility", to: "/corporate-responsibility" as const },
              { label: "Notifications", to: "/notifications" as const },
              { label: "Shop", to: "/shop" as const },
            ].map((l) => (
              <Link key={l.label} to={l.to} className="block text-sm text-primary-foreground/70 hover:text-accent">{l.label}</Link>
            ))}
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">Legal</h4>
            {LEGAL_LINKS.map((l) => (
              <Link key={l.label} to={l.to} className="block text-sm text-primary-foreground/70 hover:text-accent">{l.label}</Link>
            ))}
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 pt-8 mb-6">
          <p className="text-xs text-primary-foreground/60 leading-relaxed max-w-4xl">
            <strong className="text-primary-foreground/80">Disclaimer:</strong> Remote Sphere Group, Inc. operates as an information and referral platform. We do <strong>not</strong> guarantee employment, income, hiring outcomes, or the quality, availability, or results of any service, role, product, or third-party offering listed on this website. All listings and services are provided "as is" without warranty of any kind. See our <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link> for details.
          </p>
        </div>

        <div className="border-t border-primary-foreground/10 pt-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-primary-foreground/50">
          <p className="italic">Your privacy is our priority.</p>
          <p>Remote Sphere Group, Inc. © 2026 All Rights Reserved Worldwide</p>
          <Link to="/privacy-policy" className="hover:text-accent underline decoration-primary-foreground/20">Your Privacy Choices</Link>
        </div>
      </div>
    </footer>
  );
}
