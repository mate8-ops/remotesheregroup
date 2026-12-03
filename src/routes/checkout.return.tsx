import { createFileRoute, Link } from "@tanstack/react-router";
import { ShopHeader, ShopFooter } from "@/components/ShopChrome";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { cart } from "@/lib/cart";
import { CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/checkout/return")({
  head: () => ({ meta: [{ title: "Payment complete — Remote Sphere Group" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
  }),
  component: ReturnPage,
});

function ReturnPage() {
  const { session_id } = Route.useSearch();
  const { user } = useAuth();

  useEffect(() => {
    if (session_id) cart.clear(user?.id ?? "guest");
  }, [session_id, user?.id]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-2xl mx-auto px-6 py-20 text-center">
        <CheckCircle2 className="size-16 text-green-500 mx-auto mb-6" />
        <h1 className="text-3xl md:text-4xl font-bold mb-3">
          {session_id ? "Payment successful" : "No session found"}
        </h1>
        <p className="text-muted-foreground mb-8">
          {session_id
            ? "Thank you for your purchase. We'll be in touch with shipping details shortly."
            : "We couldn't find your checkout session."}
        </p>
        <Link to="/shop" search={{ cat: undefined }} className="inline-block px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90">
          Continue shopping
        </Link>
      </main>
      <ShopFooter />
    </div>
  );
}
