import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import heroImg from "@/assets/hero-agent.jpg";
import jobChat from "@/assets/job-chat.jpg";
import jobOrder from "@/assets/job-order.jpg";
import jobHeadset from "@/assets/job-headset.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Remotepathgroup — Work From Home Customer Service Jobs" },
      {
        name: "description",
        content:
          "Discover verified work-from-home customer service positions. Apply for live chat, order processing, and moderation roles with Remotepathgroup.",
      },
      { property: "og:title", content: "Remotepathgroup — Remote Customer Service Careers" },
      {
        property: "og:description",
        content: "Verified remote customer service jobs. Apply today.",
      },
    ],
  }),
  component: Home,
});

const NAV = [
  { label: "Home", href: "#" },
  { label: "Shop", href: "#" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

const JOBS = [
  {
    id: 1,
    title: "Live Chat Agent",
    blurb: "Provide real-time solutions to customer inquiries from global brands.",
    img: jobHeadset,
    type: "Full-time · Remote",
  },
  {
    id: 2,
    title: "Remote Order Processing",
    blurb: "Manage logistics and supply chain communications from your home office.",
    img: jobOrder,
    type: "Contract · Remote",
  },
  {
    id: 3,
    title: "Online Chat Moderator",
    blurb: "Monitor digital communities and ensure safe, healthy user interactions.",
    img: jobChat,
    type: "Part-time · Flexible",
  },
];

function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main>
        <Hero />
        <Jobs />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}

function Header() {
  return (
    <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-10">
          <a href="/" className="font-display text-2xl font-bold italic tracking-tight">
            REMOTEPATH
          </a>
          <div className="hidden lg:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            {NAV.map((n) => (
              <a key={n.label} href={n.href} className="hover:text-accent transition-colors">
                {n.label}
              </a>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <a href="#" className="hidden sm:block text-sm font-medium hover:text-accent transition-colors">
            Log In
          </a>
          <a
            href="#jobs"
            className="bg-primary text-primary-foreground px-5 py-2.5 rounded-full text-xs font-bold tracking-wider hover:opacity-90 transition-opacity"
          >
            APPLY NOW
          </a>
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
            <a
              href="#jobs"
              className="bg-accent text-accent-foreground px-8 py-4 rounded-xl font-bold hover:shadow-xl hover:shadow-accent/20 transition-all"
            >
              View Open Roles
            </a>
            <a
              href="#contact"
              className="border border-border bg-surface px-8 py-4 rounded-xl font-bold hover:bg-muted transition-all"
            >
              Book Consultation
            </a>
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
          {JOBS.map((job) => (
            <article
              key={job.id}
              className="group bg-background rounded-2xl p-6 border border-border hover:border-accent/40 hover:-translate-y-1 transition-all"
            >
              <div className="w-full aspect-square bg-muted rounded-xl mb-6 overflow-hidden">
                <img
                  src={job.img}
                  alt={job.title}
                  width={640}
                  height={640}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
              </div>
              <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-2">
                {job.type}
              </p>
              <h3 className="text-xl font-bold mb-2">{job.title}</h3>
              <p className="text-muted-foreground text-sm mb-6">{job.blurb}</p>
              <button className="w-full py-3 bg-surface border border-border rounded-lg font-bold hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors">
                Apply Now
              </button>
            </article>
          ))}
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
        <div className="text-center mb-10">
          <h2 className="text-4xl font-bold mb-3">Reach Out</h2>
          <p className="text-muted-foreground">Our team is here to help you find your next great role.</p>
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
            <button
              type="submit"
              className="sm:col-span-2 bg-primary text-primary-foreground py-4 rounded-xl font-bold hover:opacity-90 transition-opacity"
            >
              Submit
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
  value,
  onChange,
  required,
  maxLength,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  maxLength?: number;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold">{label}</label>
      <input
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        maxLength={maxLength}
        className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all"
      />
    </div>
  );
}

function Footer() {
  return (
    <footer id="about" className="bg-primary text-primary-foreground pt-20 pb-10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          <div>
            <span className="font-display text-2xl font-bold italic block mb-5">REMOTEPATH</span>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Empowering professionals to find freedom through verified remote work opportunities.
            </p>
          </div>
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50">
              Business Info
            </h4>
            <p className="text-sm text-primary-foreground/80">
              10350 Utopia Cir N
              <br />
              Boynton Beach, FL 33437
            </p>
            <a href="mailto:support@remotepathgroups.com" className="text-sm text-primary-foreground/80 hover:text-accent block">
              support@remotepathgroups.com
            </a>
            <a href="tel:18132041228" className="text-sm text-primary-foreground/80 hover:text-accent block">
              1 (813) 204-1228
            </a>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Resources
            </h4>
            {[
              { label: "COVID-19 Resources", to: "/covid-19-resources" as const },
              { label: "Job Posting Rules", to: "/job-posting-rules" as const },
              { label: "Corporate Responsibility", to: "/corporate-responsibility" as const },
              { label: "Notifications", to: "/notifications" as const },
            ].map((l) => (
              <Link key={l.label} to={l.to} className="block text-sm text-primary-foreground/70 hover:text-accent">
                {l.label}
              </Link>
            ))}
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Legal
            </h4>
            {[
              { label: "Privacy Policy", to: "/privacy-policy" as const },
              { label: "Terms & Conditions", to: "/terms" as const },
              { label: "Cookie Policy", to: "/cookie-policy" as const },
              { label: "Refund & Return Policy", to: "/refund-policy" as const },
              { label: "Shipping Policy", to: "/shipping-policy" as const },
            ].map((l) => (
              <Link key={l.label} to={l.to} className="block text-sm text-primary-foreground/70 hover:text-accent">
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 pt-8 mb-6">
          <p className="text-xs text-primary-foreground/60 leading-relaxed max-w-4xl">
            <strong className="text-primary-foreground/80">Disclaimer:</strong> Remotepathgroup, Inc. operates as an information and referral platform. We do <strong>not</strong> guarantee employment, income, hiring outcomes, or the quality, availability, or results of any service, role, or third-party offering listed on this website. All listings and services are provided "as is" without warranty of any kind. See our <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link> for details.
          </p>
        </div>

        <div className="border-t border-primary-foreground/10 pt-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-primary-foreground/50">
          <p className="italic">Your privacy is our priority.</p>
          <p>Remotepathgroup, Inc. © 2026 All Rights Reserved Worldwide</p>
          <Link to="/privacy-policy" className="hover:text-accent underline decoration-primary-foreground/20">
            Your Privacy Choices
          </Link>
        </div>
      </div>
    </footer>
  );
}
