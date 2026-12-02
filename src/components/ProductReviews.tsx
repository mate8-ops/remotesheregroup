import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import type { Product } from "@/lib/store";

type ProductReview = Database["public"]["Tables"]["product_reviews"]["Row"];
const REVIEW_COLUMNS = "id,product_id,user_id,author_name,rating,title,body,status,origin,created_at";

export function ProductReviews({ productId }: { productId: string }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pendingForUser, setPendingForUser] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from("product_reviews")
      .select(REVIEW_COLUMNS)
      .eq("product_id", productId)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(30);
    if (queryError) {
      setError("Reviews could not be loaded right now.");
      setLoading(false);
      return;
    }
    setReviews(data ?? []);
    if (user) {
      const { data: ownPending } = await supabase
        .from("product_reviews")
        .select("id")
        .eq("product_id", productId)
        .eq("user_id", user.id)
        .eq("status", "pending")
        .limit(1);
      setPendingForUser((ownPending?.length ?? 0) > 0);
    } else {
      setPendingForUser(false);
    }
    setLoading(false);
  }, [productId, user]);

  useEffect(() => {
    void loadReviews();
    const name = user?.user_metadata?.full_name;
    if (typeof name === "string") setDisplayName((current) => current || name);
  }, [loadReviews, user]);

  const customerReviews = reviews.filter((review) => review.origin === "customer");
  const average = customerReviews.length
    ? customerReviews.reduce((sum, review) => sum + review.rating, 0) / customerReviews.length
    : null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || submitting) return;
    setSubmitting(true);
    setError(null);
    const { error: insertError } = await supabase.from("product_reviews").insert({
      product_id: productId,
      user_id: user.id,
      author_name: displayName.trim().slice(0, 120) || "Customer",
      rating,
      title: title.trim().slice(0, 120),
      body: body.trim().slice(0, 2000),
      status: "pending",
      origin: "customer",
    });
    if (insertError) {
      setError("Your review could not be submitted. Please try again.");
    } else {
      setSubmitted(true);
      setPendingForUser(true);
      setTitle("");
      setBody("");
    }
    setSubmitting(false);
  };

  return (
    <section className="mt-16 border-t border-border pt-10" aria-labelledby="product-reviews-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">Customer feedback</p>
          <h2 id="product-reviews-heading" className="text-2xl font-bold">Product reviews</h2>
        </div>
        {average != null && (
          <div className="flex items-center gap-2">
            <StarRow rating={average} />
            <span className="text-sm font-bold">{average.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">({customerReviews.length})</span>
          </div>
        )}
      </div>

      {pendingForUser && (
        <p className="mb-5 border-l-2 border-accent px-4 py-2 text-sm text-muted-foreground">
          Your review is waiting for approval before it appears publicly.
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading reviews…</p>
      ) : reviews.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {reviews.map((review) => <ReviewCard key={review.id} review={review} />)}
        </div>
      ) : (
        <p className="border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">No published reviews yet.</p>
      )}

      <div className="mt-8 max-w-2xl border border-border bg-surface p-5 sm:p-6">
        <h3 className="text-lg font-bold">Write a review</h3>
        <p className="mt-1 text-sm text-muted-foreground">Reviews are checked before they appear publicly.</p>
        {user ? (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block space-y-2">
              <span className="text-sm font-semibold">Display name</span>
              <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={120} placeholder="Name shown with your review" />
            </label>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Your rating</legend>
              <div className="flex gap-1" role="radiogroup" aria-label="Choose a star rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="icon"
                    variant="ghost"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} star${value === 1 ? "" : "s"}`}
                    onClick={() => setRating(value)}
                    className={value <= rating ? "text-accent" : "text-muted-foreground"}
                  >
                    <Star className={value <= rating ? "fill-current" : ""} />
                  </Button>
                ))}
              </div>
            </fieldset>
            <label className="block space-y-2">
              <span className="text-sm font-semibold">Title (optional)</span>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Summarize your experience" />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold">Your review</span>
              <Textarea required minLength={10} maxLength={2000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Share your experience with this product." />
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {submitted && <p role="status" className="text-sm text-accent">Thanks. Your review is waiting for admin approval.</p>}
            <Button type="submit" disabled={submitting} className="font-bold">{submitting ? "Submitting…" : "Submit review"}</Button>
          </form>
        ) : (
          <div className="mt-5">
            <p className="mb-3 text-sm text-muted-foreground">Sign in to leave a review.</p>
            <Button asChild variant="outline">
              <Link to="/login" search={{ redirect: `/shop/${productId}` }}>Sign in to review</Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} className={`size-4 ${value <= Math.round(rating) ? "fill-current text-accent" : "text-muted-foreground/30"}`} aria-hidden="true" />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: ProductReview }) {
  const isOfficial = review.origin === "official";
  return (
    <article className="border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold">{review.author_name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{isOfficial ? "Official product note" : "Customer review"}</p>
        </div>
        <StarRow rating={review.rating} />
      </div>
      {review.title && <h3 className="mt-4 font-semibold">{review.title}</h3>}
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{review.body}</p>
      <p className="mt-4 text-xs text-muted-foreground">{new Date(review.created_at).toLocaleDateString()}</p>
    </article>
  );
}

export function AdminProductReviews({ products }: { products: Product[] }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [productId, setProductId] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from("product_reviews")
      .select(REVIEW_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(100);
    if (queryError) setError("Reviews could not be loaded.");
    else setReviews(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!products.length) return;
    setProductId((current) => products.some((product) => product.id === current) ? current : products[0]?.id ?? "");
  }, [products]);

  const addOfficialReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !productId || saving) return;
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from("product_reviews").insert({
      product_id: productId,
      user_id: user.id,
      author_name: "Remote Sphere Group Team",
      rating,
      title: title.trim().slice(0, 120),
      body: body.trim().slice(0, 2000),
      status: "published",
      origin: "official",
    });
    if (insertError) setError("The official product note could not be published.");
    else {
      setTitle("");
      setBody("");
      toast.success("Official product note published");
      await refresh();
    }
    setSaving(false);
  };

  const setStatus = async (review: ProductReview, status: "published" | "rejected") => {
    const { error: updateError } = await supabase.from("product_reviews").update({ status }).eq("id", review.id);
    if (updateError) {
      setError("The review status could not be updated.");
      return;
    }
    setReviews((current) => current.map((item) => item.id === review.id ? { ...item, status } : item));
  };

  const deleteReview = async (review: ProductReview) => {
    const { error: deleteError } = await supabase.from("product_reviews").delete().eq("id", review.id);
    if (deleteError) {
      setError("The review could not be deleted.");
      return;
    }
    setReviews((current) => current.filter((item) => item.id !== review.id));
  };

  const pending = reviews.filter((review) => review.status === "pending");

  return (
    <section className="mt-10 border-t border-border pt-8">
      <div className="mb-6">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">Admin tools</p>
        <h3 className="text-2xl font-bold">Product reviews</h3>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addOfficialReview} className="space-y-4 border border-border bg-surface p-5">
          <div>
            <h4 className="font-bold">Create an official product note</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Published under the Remote Sphere Group Team name, not presented as a customer testimonial.</p>
          </div>
          <Select value={productId} onValueChange={setProductId}>
            <SelectTrigger aria-label="Choose product for official note">
              <SelectValue placeholder="Choose a product" />
            </SelectTrigger>
            <SelectContent>
              {products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Official rating</span>
            <RatingPicker rating={rating} onChange={setRating} />
          </label>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Title (optional)" />
          <Textarea required minLength={10} maxLength={2000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write a factual product note." />
          <Button type="submit" disabled={!productId || saving} className="font-bold">{saving ? "Publishing…" : "Publish official note"}</Button>
        </form>

        <div className="space-y-4">
          <div>
            <h4 className="font-bold">Customer review queue</h4>
            <p className="mt-1 text-xs text-muted-foreground">{pending.length} awaiting approval · {reviews.filter((review) => review.status === "published").length} published</p>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading review queue…</p>
          ) : pending.length ? (
            <ul className="space-y-3">
              {pending.map((review) => (
                <li key={review.id} className="border border-border bg-surface p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-semibold">{products.find((product) => product.id === review.product_id)?.name ?? "Product"}</p>
                      <p className="text-xs text-muted-foreground">{review.author_name}</p>
                    </div>
                    <StarRow rating={review.rating} />
                  </div>
                  {review.title && <p className="mt-3 font-semibold">{review.title}</p>}
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{review.body}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void setStatus(review, "published")}>Approve</Button>
                    <Button size="sm" variant="outline" onClick={() => void setStatus(review, "rejected")}>Reject</Button>
                    <Button size="sm" variant="ghost" onClick={() => void deleteReview(review)}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">No customer reviews are waiting for approval.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function RatingPicker({ rating, onChange }: { rating: number; onChange: (value: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Choose a star rating">
      {[1, 2, 3, 4, 5].map((value) => (
        <Button key={value} type="button" size="icon" variant="ghost" role="radio" aria-checked={rating === value} aria-label={`${value} stars`} onClick={() => onChange(value)} className={value <= rating ? "text-accent" : "text-muted-foreground"}>
          <Star className={value <= rating ? "fill-current" : ""} />
        </Button>
      ))}
    </div>
  );
}