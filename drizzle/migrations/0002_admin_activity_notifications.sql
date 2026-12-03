ALTER TABLE public.admin_settings
  ADD COLUMN IF NOT EXISTS notification_email text;
COMMENT ON COLUMN public.admin_settings.notification_email IS 'Admin-configured recipient for order, custom request, and application alert emails.';

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS admin_notified_at timestamptz;
COMMENT ON COLUMN public.applications.admin_notified_at IS 'Marks when an admin application alert was queued, preventing duplicate alerts.';

CREATE TABLE IF NOT EXISTS public.site_activity_daily (
  activity_date date NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date),
  activity_type text NOT NULL CHECK (activity_type IN ('page_view', 'site_exit')),
  event_count bigint NOT NULL DEFAULT 0 CHECK (event_count >= 0),
  PRIMARY KEY (activity_date, activity_type)
);
GRANT ALL ON public.site_activity_daily TO service_role;
ALTER TABLE public.site_activity_daily ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.site_activity_daily IS 'Anonymous daily totals for page views and estimated site exits; no visitor identity or path is stored.';

CREATE OR REPLACE FUNCTION public.increment_site_activity(_activity_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _activity_type NOT IN ('page_view', 'site_exit') THEN
    RAISE EXCEPTION 'Invalid site activity type';
  END IF;

  INSERT INTO public.site_activity_daily (activity_date, activity_type, event_count)
  VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, _activity_type, 1)
  ON CONFLICT (activity_date, activity_type)
  DO UPDATE SET event_count = public.site_activity_daily.event_count + 1;
END;
$$;
REVOKE ALL ON FUNCTION public.increment_site_activity(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_site_activity(text) TO service_role;