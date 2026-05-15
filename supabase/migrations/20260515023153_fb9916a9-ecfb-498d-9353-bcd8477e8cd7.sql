ALTER TABLE public.payment_methods ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_payment_methods_deleted_at ON public.payment_methods (deleted_at);