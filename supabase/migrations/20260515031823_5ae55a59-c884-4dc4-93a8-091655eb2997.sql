CREATE TABLE public.admin_settings (
  id smallint PRIMARY KEY DEFAULT 1,
  access_key text NOT NULL DEFAULT '0001',
  owner_email text,
  owner_user_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_settings_singleton CHECK (id = 1)
);

INSERT INTO public.admin_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
-- No policies: only service role (server functions) can access.