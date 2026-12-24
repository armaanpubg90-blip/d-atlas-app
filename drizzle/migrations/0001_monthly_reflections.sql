CREATE TABLE public.monthly_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month text NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  content text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_reflections TO authenticated;

ALTER TABLE public.monthly_reflections ENABLE ROW LEVEL SECURITY;

CREATE POLICY monthly_reflections_select_own ON public.monthly_reflections FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY monthly_reflections_insert_own ON public.monthly_reflections FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY monthly_reflections_update_own ON public.monthly_reflections FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY monthly_reflections_delete_own ON public.monthly_reflections FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));