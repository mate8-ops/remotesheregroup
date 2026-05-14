import { Link } from "@tanstack/react-router";

export const SHOP_LEGAL_LINKS = [
  { label: "Privacy Policy", to: "/privacy-policy" as const },
  { label: "Terms & Conditions", to: "/terms" as const },
  { label: "Cookie Policy", to: "/cookie-policy" as const },
  { label: "Refund & Return Policy", to: "/refund-policy" as const },
  { label: "Shipping Policy", to: "/shipping-policy" as const },
];

export function ShopHeader({ rightSlot }: { rightSlot?: React.ReactNode }) {
  return (
    <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-6">
        <Link to="/" className="font-display text-2xl font-bold italic tracking-tight">
          REMOTESPHERE
        </Link>
        <div className="hidden md:flex items-center gap-6 text-sm font-medium">
          <Link to="/" className="hover:text-accent">Home</Link>
          <Link to="/shop" className="hover:text-accent">Shop</Link>
          <Link to="/apply" className="hover:text-accent">Apply</Link>
        </div>
        <div className="flex items-center gap-3">
          {rightSlot}
          <Link
            to="/apply"
            className="bg-accent text-accent-foreground px-4 py-2 rounded-full text-xs font-bold tracking-wider hover:opacity-90"
          >
            Apply Now
          </Link>
        </div>
      </div>
    </nav>
  );
}

export function ShopFooter() {
  return (
    <footer className="bg-primary text-primary-foreground mt-24 pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          <div>
            <span className="font-display text-2xl font-bold italic block mb-4">REMOTESPHERE</span>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Curated remote-work essentials and branded merchandise from RemoteSpheregroup.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Shop
            </h4>
            <Link to="/shop" className="block text-sm text-primary-foreground/70 hover:text-accent">All products</Link>
            <Link to="/" className="block text-sm text-primary-foreground/70 hover:text-accent">Back to homepage</Link>
            <Link to="/apply" className="block text-sm text-primary-foreground/70 hover:text-accent">Careers</Link>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Contact
            </h4>
            <p className="text-sm text-primary-foreground/80">
              1820 Brewton Dr
              <br />
              Charlotte, NC 28206
            </p>
            <a href="mailto:support@remotepathgroups.com" className="text-sm text-primary-foreground/80 hover:text-accent block">
              support@remotepathgroups.com
            </a>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Legal
            </h4>
            {SHOP_LEGAL_LINKS.map((l) => (
              <Link key={l.label} to={l.to} className="block text-sm text-primary-foreground/70 hover:text-accent">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="border-t border-primary-foreground/10 pt-6 text-xs text-primary-foreground/60 leading-relaxed">
          <strong className="text-primary-foreground/80">Disclaimer:</strong> RemoteSpheregroup, Inc. does not
          guarantee product availability, fulfillment outcomes, or any specific results from purchases. See our{" "}
          <Link to="/terms" className="underline hover:text-accent">Terms & Conditions</Link>.
        </div>
        <div className="border-t border-primary-foreground/10 mt-6 pt-6 flex flex-col md:flex-row justify-between gap-3 text-xs text-primary-foreground/50">
          <p>RemoteSpheregroup, Inc. © 2026 All Rights Reserved</p>
          <p className="italic">Your privacy is our priority.</p>
        </div>
      </div>
    </footer>
  );
}
