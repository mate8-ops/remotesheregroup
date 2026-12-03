import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, PackageCheck } from "lucide-react";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { ShopFooter, ShopHeader } from "@/components/ShopChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { submitPurchaseRequest } from "@/lib/purchase-requests.functions";
import dollImage from "@/assets/custom-reborn-doll.jpg";
import maskImage from "@/assets/custom-face-mask.jpg";

export const Route = createFileRoute("/custom-orders")({
  head: () => ({
    meta: [
      { title: "Custom Orders — Remote Sphere Group" },
      { name: "description", content: "Request a custom lifelike reborn doll, realistic face mask, or another made-to-order creation from Remote Sphere Group." },
      { property: "og:title", content: "Custom Orders — Remote Sphere Group" },
      { property: "og:description", content: "Share your idea for a custom reborn doll, face mask, or other one-of-a-kind piece." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomOrdersPage,
});

type RequestKind = "doll" | "mask" | "other";

const REQUEST_TYPES: { id: RequestKind; title: string; detail: string; image?: string; alt?: string }[] = [
  { id: "doll", title: "Reborn doll", detail: "A lifelike collectible made to your preferences.", image: dollImage, alt: "A realistic handcrafted reborn doll" },
  { id: "mask", title: "Custom face mask", detail: "A realistic custom mask based on your idea.", image: maskImage, alt: "A realistic face mask displayed on a stand" },
  { id: "other", title: "Another custom item", detail: "Describe a different made-to-order request." },
];

function CustomOrdersPage() {
  const { user } = useAuth();
  const sendRequest = useServerFn(submitPurchaseRequest);
  const [kind, setKind] = useState<RequestKind>("doll");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email) setEmail((current) => current || user.email || "");
    const fullNameFromAccount = user?.user_metadata?.full_name;
    if (typeof fullNameFromAccount === "string") setFullName((current) => current || fullNameFromAccount);
  }, [user]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selected = REQUEST_TYPES.find((option) => option.id === kind);
    if (!selected || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await sendRequest({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          notes: `Custom request: ${selected.title}\n\n${details.trim()}`,
          items: [{
            productId: `custom-${selected.id}`,
            name: `Custom order — ${selected.title}`,
            price: 0,
            qty: 1,
          }],
          source: "product",
        },
      });
      setRequestId(result.id);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not send your request. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ShopHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10 sm:py-14">
        <div className="mb-8 max-w-3xl">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">Made to order</p>
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Tell us what you have in mind.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Request a realistic custom face mask, a lifelike reborn doll, or another piece. We’ll review your idea and confirm timing and a quote before payment.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] lg:items-start">
          <section className="border border-border bg-surface p-5 sm:p-8">
            {requestId ? (
              <div className="py-8 text-center sm:py-12">
                <span className="mx-auto mb-5 grid size-14 place-items-center border border-accent/40 bg-accent/10 text-accent">
                  <Check className="size-7" aria-hidden="true" />
                </span>
                <h2 className="text-2xl font-bold">Request received</h2>
                <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  Your custom order request is with our team. Keep this reference for your records.
                </p>
                <p className="mt-4 font-mono text-lg font-bold text-accent">{requestId.slice(0, 8).toUpperCase()}</p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <Button asChild variant="outline"><Link to="/shop" search={{ cat: undefined }}>Browse store products</Link></Button>
                  <Button asChild><Link to="/">Back to home</Link></Button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-6">
                <fieldset>
                  <legend className="mb-3 text-sm font-bold">What would you like to request?</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {REQUEST_TYPES.map((option) => (
                      <Button
                        key={option.id}
                        type="button"
                        variant="outline"
                        aria-pressed={kind === option.id}
                        onClick={() => setKind(option.id)}
                        className={`h-full min-h-40 flex-col items-stretch justify-start gap-0 overflow-hidden whitespace-normal rounded-none p-0 text-left ${kind === option.id ? "border-primary ring-2 ring-ring" : "border-border"}`}
                      >
                        {option.image ? (
                          <img src={option.image} alt={option.alt || ""} width={960} height={1200} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                        ) : (
                          <span className="grid aspect-[4/3] w-full place-items-center bg-muted text-muted-foreground">
                            <PackageCheck className="size-8" aria-hidden="true" />
                          </span>
                        )}
                        <span className="flex flex-1 flex-col p-3">
                          <span className="text-sm font-bold text-foreground">{option.title}</span>
                          <span className="mt-1 text-xs leading-relaxed text-muted-foreground">{option.detail}</span>
                        </span>
                      </Button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Full name">
                    <Input required autoComplete="name" maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" />
                  </FormField>
                  <FormField label="Email address">
                    <Input required type="email" autoComplete="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
                  </FormField>
                  <FormField label="Phone number">
                    <Input required type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Your phone number" />
                  </FormField>
                  <div className="sm:col-span-2">
                    <FormField label="Delivery address">
                      <AddressAutocomplete value={address} onChange={setAddress} required placeholder="Street, city, state, postal code" rows={3} />
                    </FormField>
                  </div>
                  <div className="sm:col-span-2">
                    <FormField label="Describe your idea">
                      <Textarea required minLength={10} maxLength={750} rows={5} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Tell us about the look, features, size, colors, or other details you would like us to consider." />
                    </FormField>
                    <p className="mt-1 text-right text-xs text-muted-foreground">{details.length} / 750</p>
                  </div>
                </div>

                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">No payment is taken with this request. Our team will confirm the design, price, and next steps before checkout.</p>
                  <Button type="submit" size="lg" disabled={busy} className="shrink-0 font-bold">
                    {busy ? "Sending…" : "Send custom request"} <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </form>
            )}
          </section>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="border border-border bg-surface p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Already listed for sale?</p>
              <h2 className="mt-2 text-xl font-bold">Shop available products</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Products added by the Remote Sphere Group team are in the main store.</p>
              <Button asChild variant="outline" className="mt-4 font-bold">
                <Link to="/shop" search={{ cat: undefined }}>View store <ArrowRight aria-hidden="true" /></Link>
              </Button>
            </div>
            <div className="border-l-2 border-accent px-5 py-2">
              <p className="text-sm font-bold">A few useful details</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Clear measurements, preferred colors, reference descriptions, and delivery requirements help us review your request.
              </p>
            </div>
          </aside>
        </div>
      </main>
      <ShopFooter />
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}