CREATE TABLE public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 1 AND 120),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL DEFAULT '' CHECK (char_length(title) <= 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
  origin text NOT NULL DEFAULT 'customer' CHECK (origin IN ('customer', 'official')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_reviews TO authenticated;
GRANT SELECT ON public.product_reviews TO anon;
GRANT ALL ON public.product_reviews TO service_role;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read published product reviews" ON public.product_reviews FOR SELECT TO anon, authenticated USING (status = 'published');
CREATE POLICY "Review authors can read their submissions" ON public.product_reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Signed-in customers can submit pending reviews" ON public.product_reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND origin = 'customer' AND status = 'pending');
CREATE POLICY "Authors can edit pending product reviews" ON public.product_reviews FOR UPDATE TO authenticated USING (auth.uid() = user_id AND origin = 'customer' AND status = 'pending') WITH CHECK (auth.uid() = user_id AND origin = 'customer' AND status = 'pending');
CREATE POLICY "Admins manage product reviews" ON public.product_reviews FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX product_reviews_product_status_created_idx ON public.product_reviews(product_id, status, created_at DESC);