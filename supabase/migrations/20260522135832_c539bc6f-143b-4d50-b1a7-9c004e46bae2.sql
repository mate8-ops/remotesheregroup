
-- Soft delete for products and applications
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_products_deleted_at ON public.products(deleted_at);
CREATE INDEX IF NOT EXISTS idx_applications_deleted_at ON public.applications(deleted_at);

-- Products: only show non-deleted to the public; admins see all (existing admin ALL policy already handles that)
DROP POLICY IF EXISTS "Products are viewable by everyone" ON public.products;
CREATE POLICY "Products are viewable by everyone"
  ON public.products FOR SELECT
  USING (deleted_at IS NULL);

-- Applications: users only see their own non-deleted
DROP POLICY IF EXISTS "Users view own applications" ON public.applications;
CREATE POLICY "Users view own applications"
  ON public.applications FOR SELECT
  USING (auth.uid() = user_id AND deleted_at IS NULL);
