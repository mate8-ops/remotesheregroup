CREATE TABLE public.site_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  remote_work_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read site settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can update site settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
INSERT INTO public.site_settings (id, remote_work_enabled) VALUES (1, false) ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.application_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  sender_type text NOT NULL CHECK (sender_type IN ('admin', 'applicant')),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.application_messages TO authenticated;
GRANT ALL ON public.application_messages TO service_role;
ALTER TABLE public.application_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read application messages" ON public.application_messages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Applicants can read messages on their applications" ON public.application_messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.applications AS a WHERE a.id = application_id AND a.user_id = auth.uid() AND a.deleted_at IS NULL));
CREATE POLICY "Admins can send application messages" ON public.application_messages FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid() AND sender_type = 'admin' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Applicants can send messages on their applications" ON public.application_messages FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid() AND sender_type = 'applicant' AND EXISTS (SELECT 1 FROM public.applications AS a WHERE a.id = application_id AND a.user_id = auth.uid() AND a.deleted_at IS NULL));
CREATE INDEX application_messages_application_created_idx ON public.application_messages(application_id, created_at);