import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import logoMark from "@/assets/logo-remotesphere.png";

interface LegalLayoutProps {
  title: string;
  updated?: string;
  children: ReactNode;
}

export function LegalLayout({ title, updated = "May 14, 2026", children }: LegalLayoutProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center" aria-label="Remote Sphere Group home">
            <img src={logoMark} alt="Remote Sphere Group logo" width={64} height={64} className="size-16 object-contain" />
          </Link>
          <Link
            to="/"
            className="text-sm font-medium text-muted-foreground hover:text-accent transition-colors"
          >
            ← Back to home
          </Link>
        </div>
      </nav>

      <article className="max-w-3xl mx-auto px-6 py-16">
        <p className="text-xs font-semibold text-accent uppercase tracking-wider mb-3">
          Last updated · {updated}
        </p>
        <h1 className="text-4xl md:text-5xl font-bold mb-10">{title}</h1>

        <div className="mb-10 p-5 rounded-xl border border-accent/30 bg-accent/5">
          <p className="text-sm text-foreground/80 leading-relaxed">
            <strong>Important notice:</strong> Remote Sphere Group, Inc. operates as an information and
            referral platform. We do <strong>not</strong> guarantee employment, income, placement,
            or the quality, availability, or outcome of any service, role, or third-party offering
            listed on this website. All listings are provided "as is" without warranty of any kind.
          </p>
        </div>

        <div className="prose-content space-y-6 text-foreground/85 leading-relaxed">{children}</div>

        <div className="mt-16 pt-8 border-t border-border text-sm text-muted-foreground">
          Questions? Contact us at{" "}
          <a href="/#contact" className="text-accent hover:underline">
            help@remotespheregroup.com
          </a>{" "}
          or call +1 (956) 325-1433.
        </div>
      </article>

      <footer className="bg-primary text-primary-foreground py-8 mt-10">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-primary-foreground/60">
          Remote Sphere Group, Inc. © 2026 All Rights Reserved Worldwide
        </div>
      </footer>
    </div>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

export function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-2xl font-bold mt-10 mb-3 text-foreground">{children}</h2>;
}

export function UL({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-6 space-y-2">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
