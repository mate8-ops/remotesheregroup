CREATE TABLE public.purchase_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  notes text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal_cents bigint NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'product',
  status text NOT NULL DEFAULT 'new',
  emailed boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit purchase requests"
  ON public.purchase_requests FOR INSERT
  WITH CHECK ((user_id IS NULL) OR (auth.uid() = user_id));

CREATE POLICY "Users view own purchase requests"
  ON public.purchase_requests FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins view all purchase requests"
  ON public.purchase_requests FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update purchase requests"
  ON public.purchase_requests FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete purchase requests"
  ON public.purchase_requests FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));