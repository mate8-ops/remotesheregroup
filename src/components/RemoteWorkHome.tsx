import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShopHeader } from "@/components/ShopChrome";
import heroImg from "@/assets/hero-agent.jpg";
import logoMark from "@/assets/logo-remotesphere.png";
import jobChat from "@/assets/job-chat.jpg";
import jobOrder from "@/assets/job-order.jpg";
import jobHeadset from "@/assets/job-headset.jpg";
import { jobsStore, type Job } from "@/lib/store";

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

export function RemoteWorkHome() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <ShopHeader />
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

function Hero() {
  return (
    <section className="relative pt-20 pb-32 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-[1.1fr_1fr] gap-16 items-center">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 mb-6 px-3 py-1.5 rounded-full bg-accent/10 border border-accent/20">
            <span className="size-1.5 rounded-full bg-accent" />
            <span className="text-xs font-semibold text-accent-foreground/80">Remote work opportunities</span>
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
            <Link to="/apply" search={{ role: undefined }} className="bg-accent text-accent-foreground px-8 py-4 rounded-xl font-bold hover:shadow-xl hover:shadow-accent/20 transition-all">
              View Open Roles
            </Link>
            <Link to="/shop" search={{ cat: undefined }} className="border border-border bg-surface px-8 py-4 rounded-xl font-bold hover:bg-muted transition-all">
              Shop Now
            </Link>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-6 bg-accent/20 rounded-[2rem] blur-3xl -z-10" />
          <img
            src={heroImg}
            fetchPriority="high"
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
            <p className="text-muted-foreground">Explore remote roles and application options</p>
          </div>
          <Link to="/careers" className="text-accent font-semibold flex items-center gap-2 group">
            View remote opportunities
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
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
  return (
    <section id="contact" className="py-24">
      <div className="max-w-4xl mx-auto px-6 bg-surface rounded-3xl p-8 md:p-12 shadow-sm border border-border">
        <div className="text-center mb-8">
          <h2 className="text-4xl font-bold mb-3">Reach Out</h2>
          <p className="text-muted-foreground">Our team is here to help you find your next great role.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <a href="mailto:help@remotespheregroup.com" className="p-4 rounded-xl bg-background border border-border hover:border-accent">
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Email</p>
            <p className="font-semibold break-all">help@remotespheregroup.com</p>
          </a>
          <a href="tel:+19563251433" className="p-4 rounded-xl bg-background border border-border hover:border-accent">
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Phone</p>
            <p className="font-semibold">+1 (956) 325-1433</p>
          </a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground pt-20 pb-10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          <div>
            <div className="flex items-center mb-5">
              <img src={logoMark} alt="Remote Sphere Group logo" width={72} height={72} className="size-20 object-contain" />
            </div>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Empowering professionals to find freedom through verified remote work opportunities.
            </p>
          </div>
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50">Business Info</h4>
            <p className="text-sm text-primary-foreground/80">2206 Sailfish Avenue<br />Pharr, TX 78577<br />United States</p>
            <a href="mailto:help@remotespheregroup.com" className="text-sm text-primary-foreground/80 hover:text-accent block">
              help@remotespheregroup.com
            </a>
            <a href="tel:+19563251433" className="text-sm text-primary-foreground/80 hover:text-accent block">
              +1 (956) 325-1433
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
