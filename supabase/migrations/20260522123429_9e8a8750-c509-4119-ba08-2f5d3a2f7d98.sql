
-- ============ ROLES ============
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'user');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins view all roles" ON public.user_roles;
CREATE POLICY "Admins view all roles" ON public.user_roles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- ============ PRODUCTS ============
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price_cents bigint NOT NULL DEFAULT 0,
  description text,
  category text,
  image text,
  images text[] NOT NULL DEFAULT '{}',
  videos text[] NOT NULL DEFAULT '{}',
  stock integer,
  url text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Products are viewable by everyone" ON public.products;
CREATE POLICY "Products are viewable by everyone" ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage products" ON public.products;
CREATE POLICY "Admins manage products" ON public.products FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ APPLICATIONS ============
CREATE TABLE IF NOT EXISTS public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  role_id text,
  role_title text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  message text,
  city_state text,
  country text,
  work_schedule text,
  start_date text,
  desired_salary text,
  has_remote_experience text,
  recent_employer text,
  job_title text,
  years_experience text,
  relevant_skills text,
  has_internet_and_computer text,
  legally_authorized text,
  agreed_no_guarantee boolean DEFAULT false,
  agreed_accurate boolean DEFAULT false,
  documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'submitted',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own applications" ON public.applications;
CREATE POLICY "Users view own applications" ON public.applications FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins view all applications" ON public.applications;
CREATE POLICY "Admins view all applications" ON public.applications FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can submit applications" ON public.applications;
CREATE POLICY "Anyone can submit applications" ON public.applications FOR INSERT
  WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins update applications" ON public.applications;
CREATE POLICY "Admins update applications" ON public.applications FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS applications_user_id_idx ON public.applications(user_id);
CREATE INDEX IF NOT EXISTS applications_created_at_idx ON public.applications(created_at DESC);

-- ============ STORAGE BUCKETS ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-media', 'product-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('application-docs', 'application-docs', false)
ON CONFLICT (id) DO NOTHING;

-- product-media policies
DROP POLICY IF EXISTS "Anyone can view product media" ON storage.objects;
CREATE POLICY "Anyone can view product media" ON storage.objects FOR SELECT
  USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS "Admins upload product media" ON storage.objects;
CREATE POLICY "Admins upload product media" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-media' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update product media" ON storage.objects;
CREATE POLICY "Admins update product media" ON storage.objects FOR UPDATE
  USING (bucket_id = 'product-media' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete product media" ON storage.objects;
CREATE POLICY "Admins delete product media" ON storage.objects FOR DELETE
  USING (bucket_id = 'product-media' AND public.has_role(auth.uid(), 'admin'));

-- application-docs policies (folder = user_id)
DROP POLICY IF EXISTS "Users upload own app docs" ON storage.objects;
CREATE POLICY "Users upload own app docs" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'application-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users view own app docs" ON storage.objects;
CREATE POLICY "Users view own app docs" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'application-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Admins view all app docs" ON storage.objects;
CREATE POLICY "Admins view all app docs" ON storage.objects FOR SELECT
  USING (bucket_id = 'application-docs' AND public.has_role(auth.uid(), 'admin'));

-- Guest applicants (no auth) need to be able to upload to an 'anon' folder.
DROP POLICY IF EXISTS "Anon upload app docs to anon folder" ON storage.objects;
CREATE POLICY "Anon upload app docs to anon folder" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'application-docs'
    AND (storage.foldername(name))[1] = 'anon'
  );

-- ============ PROMOTE ADMIN ============
CREATE OR REPLACE FUNCTION public.promote_self_to_admin(_access_key text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key text;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  SELECT access_key INTO v_key FROM public.admin_settings WHERE id = 1;
  IF v_key IS NULL OR v_key <> _access_key THEN
    RETURN false;
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN true;
END $$;
