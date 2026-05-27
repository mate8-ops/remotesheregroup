import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, ShoppingCart, LogOut, User as UserIcon, Bell, Settings, Shield } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ADMIN_SESSION_KEY, PRODUCT_CATEGORIES } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { cart } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { useIsSeller, useIsAdmin } from "@/lib/useUserRoles";
import logoMark from "@/assets/logo-remotesphere.png";

export const SHOP_LEGAL_LINKS = [
  { label: "Privacy Policy", to: "/privacy-policy" as const },
  { label: "Terms & Conditions", to: "/terms" as const },
  { label: "Cookie Policy", to: "/cookie-policy" as const },
  { label: "Refund, Return & Cancellation Policy", to: "/refund-policy" as const },
  { label: "Shipping Policy", to: "/shipping-policy" as const },
];

export function ShopHeader({ rightSlot }: { rightSlot?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [profile, setProfile] = useState<{
    full_name: string | null;
    avatar_url: string | null;
  } | null>(null);
  const { isSeller } = useIsSeller();
  const { isAdmin } = useIsAdmin();
  const [hasAdminSession, setHasAdminSession] = useState(false);
  const canSeeAdminMenu = isAdmin || hasAdminSession;

  useEffect(() => {
    const uid = user?.id ?? "guest";
    const sync = () => setCartCount(cart.count(uid));
    sync();
    window.addEventListener(cart.EVT, sync);
    return () => window.removeEventListener(cart.EVT, sync);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          setProfile(data as { full_name: string | null; avatar_url: string | null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => setHasAdminSession(sessionStorage.getItem(ADMIN_SESSION_KEY) === "1");
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [open]);

  return (
    <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-3" aria-label="Sphere Store home">
          <img
            src={logoMark}
            alt="Remote Sphere Group logo"
            width={64}
            height={64}
            className="size-16 object-contain"
          />
          <span className="font-display text-xl sm:text-2xl font-bold italic tracking-tight">
            SPHERE STORE
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {rightSlot}

          <Link
            to="/cart"
            aria-label="Cart"
            className="relative size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
          >
            <ShoppingCart className="size-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold inline-flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <>
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
              >
                <Bell className="size-5" />
              </Link>
              {/* Wallet removed */}
              <Link
                to="/profile"
                title={profile?.full_name || user.email || "Profile"}
                className="hidden sm:inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-border hover:bg-muted"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Profile"
                    className="size-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="size-7 inline-flex items-center justify-center rounded-full bg-accent text-accent-foreground text-xs font-bold uppercase">
                    {profile?.full_name?.charAt(0) || user.email?.charAt(0) || "?"}
                  </span>
                )}
                <span className="text-xs font-bold max-w-[140px] truncate">
                  {profile?.full_name || user.email || "Account"}
                </span>
              </Link>
              <button
                onClick={() => signOut()}
                aria-label="Sign out"
                className="hidden sm:inline-flex items-center justify-center size-10 rounded-lg border border-border hover:bg-muted"
                title="Sign out"
              >
                <LogOut className="size-4" />
              </button>
            </>
          ) : null}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
              >
                <Menu className="size-5" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full sm:max-w-sm bg-surface border-l border-border p-0 flex max-h-dvh flex-col overflow-hidden"
            >
              <div className="p-6 border-b border-border flex items-center gap-2.5 shrink-0">
                <img
                  src={logoMark}
                  alt="Remote Sphere Group logo"
                  width={56}
                  height={56}
                  className="size-14 object-contain"
                />
                <span className="font-display text-lg font-bold italic tracking-tight">
                  REMOTE SPHERE GROUP
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 space-y-8">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Menu
                  </h3>
                  <ul className="space-y-1">
                    <li>
                      <Link
                        to="/"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        Home
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/"
                        hash="jobs"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        Remote Jobs
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/shop"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        Shop
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/"
                        hash="about"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        About
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/"
                        hash="contact"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        Contact
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/track"
                        onClick={() => setOpen(false)}
                        className="block py-2 text-lg font-semibold hover:text-accent"
                      >
                        Track order
                      </Link>
                    </li>
                  </ul>
                </div>
                {user && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                      Account
                    </h3>
                    <ul className="space-y-1">
                      <li>
                        <Link
                          to="/cart"
                          onClick={() => setOpen(false)}
                          className="block py-2 text-base font-semibold hover:text-accent"
                        >
                          Cart{cartCount > 0 ? ` (${cartCount})` : ""}
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/orders"
                          onClick={() => setOpen(false)}
                          className="block py-2 text-base font-semibold hover:text-accent"
                        >
                          Orders
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/profile"
                          onClick={() => setOpen(false)}
                          className="block py-2 text-base font-semibold hover:text-accent"
                        >
                          Profile
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/applications"
                          onClick={() => setOpen(false)}
                          className="block py-2 text-base font-semibold hover:text-accent"
                        >
                          My applications
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/addresses"
                          onClick={() => setOpen(false)}
                          className="block py-2 text-base font-semibold hover:text-accent"
                        >
                          Delivery addresses
                        </Link>
                      </li>
                      {isSeller && (
                        <li>
                          <Link
                            to="/sell"
                            onClick={() => setOpen(false)}
                            className="block py-2 text-base font-semibold text-accent hover:opacity-80"
                          >
                            Add products
                          </Link>
                        </li>
                      )}
                      <li>
                        <button
                          onClick={() => {
                            setOpen(false);
                            signOut();
                          }}
                          className="block py-2 text-base font-semibold hover:text-accent text-left w-full"
                        >
                          Sign out
                        </button>
                      </li>
                    </ul>
                  </div>
                )}
                {canSeeAdminMenu && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                      <Shield className="size-3.5" /> Admin
                    </h3>
                    <ul className="space-y-1">
                      <li>
                        <Link
                          to="/uradmin"
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2 py-2 text-base font-semibold text-accent hover:opacity-80"
                        >
                          <Settings className="size-4 shrink-0" />{" "}
                          <span>Settings & admin dashboard</span>
                        </Link>
                      </li>
                    </ul>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Catalogs
                  </h3>
                  <ul className="space-y-1">
                    <li>
                      <Link
                        to="/shop"
                        search={{}}
                        onClick={() => setOpen(false)}
                        className="block py-1.5 text-sm font-medium hover:text-accent"
                      >
                        All products
                      </Link>
                    </li>
                    {PRODUCT_CATEGORIES.map((c) => (
                      <li key={c}>
                        <Link
                          to="/shop"
                          search={{ cat: c }}
                          onClick={() => setOpen(false)}
                          className="block py-1.5 text-sm text-muted-foreground hover:text-accent"
                        >
                          {c}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Legal
                  </h3>
                  <ul className="space-y-1">
                    {SHOP_LEGAL_LINKS.map((l) => (
                      <li key={l.label}>
                        <Link
                          to={l.to}
                          onClick={() => setOpen(false)}
                          className="block py-1.5 text-sm text-muted-foreground hover:text-accent"
                        >
                          {l.label}
                        </Link>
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

export function ShopFooter() {
  return (
    <footer className="bg-primary text-primary-foreground mt-24 pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          <div>
            <div className="flex items-center mb-4">
              <img
                src={logoMark}
                alt="Remote Sphere Group logo"
                width={72}
                height={72}
                className="size-20 object-contain"
              />
            </div>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Curated remote-work essentials and branded merchandise from Remote Sphere Group.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Shop
            </h4>
            <Link to="/shop" className="block text-sm text-primary-foreground/70 hover:text-accent">
              All products
            </Link>
            <Link to="/" className="block text-sm text-primary-foreground/70 hover:text-accent">
              Back to homepage
            </Link>
            <Link
              to="/apply"
              className="block text-sm text-primary-foreground/70 hover:text-accent"
            >
              Careers
            </Link>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Contact
            </h4>
            <p className="text-sm text-primary-foreground/80">
              2206 Sailfish Avenue
              <br />
              Pharr, TX 78577
              <br />
              United States
            </p>
            <a
              href="/#contact"
              className="text-sm text-primary-foreground/80 hover:text-accent block"
            >
              help@remotespheregroup.com
            </a>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary-foreground/50 mb-3">
              Legal
            </h4>
            {SHOP_LEGAL_LINKS.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                className="block text-sm text-primary-foreground/70 hover:text-accent"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="border-t border-primary-foreground/10 pt-6 text-xs text-primary-foreground/60 leading-relaxed">
          <strong className="text-primary-foreground/80">Disclaimer:</strong> Remote Sphere Group,
          Inc. does not guarantee product availability, fulfillment outcomes, or any specific
          results from purchases. See our{" "}
          <Link to="/terms" className="underline hover:text-accent">
            Terms & Conditions
          </Link>
          .
        </div>
        <div className="border-t border-primary-foreground/10 mt-6 pt-6 flex flex-col md:flex-row justify-between gap-3 text-xs text-primary-foreground/50">
          <p>Remote Sphere Group, Inc. © 2026 All Rights Reserved</p>
          <p className="italic">Your privacy is our priority.</p>
        </div>
      </div>
    </footer>
  );
}
