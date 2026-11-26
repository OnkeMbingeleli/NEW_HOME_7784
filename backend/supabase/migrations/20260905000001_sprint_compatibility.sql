-- Data and access rules required by the CODETA operations workflows.

DO $$
DECLARE
  role_type regtype;
  role_kind "char";
  constraint_name text;
BEGIN
  SELECT a.atttypid::regtype, t.typtype
    INTO role_type, role_kind
    FROM pg_attribute a
    JOIN pg_type t ON t.oid = a.atttypid
   WHERE a.attrelid = 'public.user_roles'::regclass
     AND a.attname = 'role'
     AND NOT a.attisdropped;

  IF role_kind = 'e' THEN
    EXECUTE format('ALTER TYPE %s ADD VALUE IF NOT EXISTS %L', role_type, 'master_key');
  ELSE
    FOR constraint_name IN
      SELECT c.conname
        FROM pg_constraint c
       WHERE c.conrelid = 'public.user_roles'::regclass
         AND c.contype = 'c'
         AND pg_get_constraintdef(c.oid) ILIKE '%role%'
    LOOP
      EXECUTE format('ALTER TABLE public.user_roles DROP CONSTRAINT %I', constraint_name);
    END LOOP;
    ALTER TABLE public.user_roles
      ADD CONSTRAINT user_roles_role_allowed
      CHECK (role::text IN ('master_key', 'super_admin', 'management', 'marshal', 'patroller'));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_codeta_role(p_user_id uuid, p_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles
     WHERE user_id = p_user_id
        AND p_user_id = auth.uid()
       AND role::text = p_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_codeta_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_codeta_role(auth.uid(), 'master_key')
    OR public.has_codeta_role(auth.uid(), 'super_admin')
    OR public.has_codeta_role(auth.uid(), 'management')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_codeta_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_codeta_role(auth.uid(), 'master_key')
    OR public.has_codeta_role(auth.uid(), 'super_admin')
  );
$$;

REVOKE ALL ON FUNCTION public.has_codeta_role(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_codeta_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_codeta_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_codeta_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_codeta_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_codeta_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.consume_subhead_login_attempt(
  p_office_id uuid,
  p_ip text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_limit < 1 OR p_window_seconds < 1 OR length(p_ip) > 64 THEN
    RAISE EXCEPTION 'Invalid login throttle parameters';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('subhead:' || p_office_id::text || ':' || p_ip));
  DELETE FROM public.subhead_login_attempts
   WHERE office_id = p_office_id
     AND ip = p_ip
     AND attempted_at < now() - make_interval(secs => p_window_seconds);

  SELECT count(*) INTO v_count
    FROM public.subhead_login_attempts
   WHERE office_id = p_office_id
     AND ip = p_ip
     AND attempted_at >= now() - make_interval(secs => p_window_seconds);
  IF v_count >= p_limit THEN
    RETURN false;
  END IF;

  INSERT INTO public.subhead_login_attempts (office_id, ip) VALUES (p_office_id, p_ip);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_subhead_login_attempt(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_subhead_login_attempt(uuid, text, integer, integer) TO service_role;

-- Role changes are only available to Super Admin and Master Key accounts.
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'user_roles'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.user_roles', policy_row.policyname);
  END LOOP;
END;
$$;
CREATE POLICY user_roles_read_self_or_admin ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_codeta_admin());
CREATE POLICY user_roles_insert_admin ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    (role::text <> 'master_key' AND public.is_codeta_admin())
    OR public.has_codeta_role(auth.uid(), 'master_key')
  );
CREATE POLICY user_roles_delete_admin ON public.user_roles
  FOR DELETE TO authenticated
  USING (
    (role::text <> 'master_key' AND public.is_codeta_admin())
    OR public.has_codeta_role(auth.uid(), 'master_key')
  );

-- Owner PII and vehicle records are never directly accessible to anon.
-- Public registration uses the atomic SECURITY DEFINER RPC from hardening.sql.
DO $$
DECLARE
  policy_row record;
  target_table text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['owners', 'vehicles']
  LOOP
    FOR policy_row IN
      SELECT policyname FROM pg_policies
       WHERE schemaname = 'public' AND tablename = target_table
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, target_table);
    END LOOP;
  END LOOP;
END;
$$;
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY owners_staff_read ON public.owners
  FOR SELECT TO authenticated USING (public.is_codeta_staff());
CREATE POLICY owners_staff_insert ON public.owners
  FOR INSERT TO authenticated WITH CHECK (public.is_codeta_staff());
CREATE POLICY owners_staff_update ON public.owners
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());
CREATE POLICY owners_admin_delete ON public.owners
  FOR DELETE TO authenticated USING (public.is_codeta_admin());
CREATE POLICY vehicles_staff_read ON public.vehicles
  FOR SELECT TO authenticated USING (public.is_codeta_staff());
CREATE POLICY vehicles_staff_insert ON public.vehicles
  FOR INSERT TO authenticated WITH CHECK (public.is_codeta_staff());
CREATE POLICY vehicles_staff_update ON public.vehicles
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());
CREATE POLICY vehicles_admin_delete ON public.vehicles
  FOR DELETE TO authenticated USING (public.is_codeta_admin());

CREATE OR REPLACE FUNCTION public.assign_owner_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.owner_code IS NULL OR btrim(NEW.owner_code) = '' THEN
    NEW.owner_code := 'LAG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_assign_owner_code ON public.owners;
CREATE TRIGGER trg_assign_owner_code
  BEFORE INSERT ON public.owners
  FOR EACH ROW EXECUTE FUNCTION public.assign_owner_code();
CREATE UNIQUE INDEX IF NOT EXISTS owners_owner_code_unique
  ON public.owners (owner_code)
  WHERE owner_code IS NOT NULL;

-- Marshal-originated loads cannot be inserted under another user's identity.
ALTER TABLE public.loads
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;
ALTER TABLE public.loads ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'loads'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.loads', policy_row.policyname);
  END LOOP;
END;
$$;
CREATE POLICY loads_read_self_or_staff ON public.loads
  FOR SELECT TO authenticated
  USING (marshal_id = auth.uid() OR public.is_codeta_staff());
CREATE POLICY loads_insert_self ON public.loads
  FOR INSERT TO authenticated
  WITH CHECK (
    marshal_id = auth.uid()
    AND public.has_codeta_role(auth.uid(), 'marshal')
  );
CREATE POLICY loads_staff_update ON public.loads
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());
CREATE POLICY loads_admin_delete ON public.loads
  FOR DELETE TO authenticated USING (public.is_codeta_admin());

CREATE OR REPLACE FUNCTION public.get_vehicle_for_operations(p_number_plate text)
RETURNS TABLE (
  id uuid,
  number_plate text,
  primary_route_id uuid,
  seats integer,
  active boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT v.id, v.number_plate, v.primary_route_id, v.seats, v.active
    FROM public.vehicles v
   WHERE upper(v.number_plate) = upper(trim(p_number_plate))
     AND (
       public.has_codeta_role(auth.uid(), 'marshal')
       OR public.is_codeta_staff()
     )
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_vehicle_for_operations(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_vehicle_for_operations(text) TO authenticated;

ALTER TABLE public.patrol_reports
  ADD COLUMN IF NOT EXISTS evidence_paths text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.patrol_reports ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'patrol_reports'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.patrol_reports', policy_row.policyname);
  END LOOP;
END;
$$;
CREATE POLICY patrol_reports_read_self_or_staff ON public.patrol_reports
  FOR SELECT TO authenticated
  USING (patroller_id = auth.uid() OR public.is_codeta_staff());
CREATE POLICY patrol_reports_insert_self ON public.patrol_reports
  FOR INSERT TO authenticated
  WITH CHECK (patroller_id = auth.uid() AND public.has_codeta_role(auth.uid(), 'patroller'));
CREATE POLICY patrol_reports_staff_update ON public.patrol_reports
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());

ALTER TABLE public.emergency_reports
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;
DROP POLICY IF EXISTS emergency_reports_insert_own ON public.emergency_reports;
CREATE POLICY emergency_reports_insert_own ON public.emergency_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = auth.uid()
    AND public.has_codeta_role(auth.uid(), 'marshal')
  );
DROP POLICY IF EXISTS emergency_reports_read_own_or_staff ON public.emergency_reports;
CREATE POLICY emergency_reports_read_own_or_staff ON public.emergency_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.is_codeta_staff());
DROP POLICY IF EXISTS emergency_reports_staff_update ON public.emergency_reports;
CREATE POLICY emergency_reports_staff_update ON public.emergency_reports
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());

DROP POLICY IF EXISTS route_alerts_insert_own ON public.route_alerts;
CREATE POLICY route_alerts_insert_own ON public.route_alerts
  FOR INSERT TO authenticated
  WITH CHECK (
    marshal_id = auth.uid()
    AND public.has_codeta_role(auth.uid(), 'marshal')
  );
DROP POLICY IF EXISTS route_alerts_read_own_or_staff ON public.route_alerts;
CREATE POLICY route_alerts_read_own_or_staff ON public.route_alerts
  FOR SELECT TO authenticated
  USING (marshal_id = auth.uid() OR public.is_codeta_staff());
DROP POLICY IF EXISTS route_alerts_staff_update ON public.route_alerts;
CREATE POLICY route_alerts_staff_update ON public.route_alerts
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'patrol-evidence',
  'patrol-evidence',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'];
DROP POLICY IF EXISTS patrol_evidence_insert_own ON storage.objects;
CREATE POLICY patrol_evidence_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'patrol-evidence'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
DROP POLICY IF EXISTS patrol_evidence_read_own_or_staff ON storage.objects;
CREATE POLICY patrol_evidence_read_own_or_staff ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'patrol-evidence'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_codeta_staff()
    )
  );
DROP POLICY IF EXISTS patrol_evidence_delete_own_or_admin ON storage.objects;
CREATE POLICY patrol_evidence_delete_own_or_admin ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'patrol-evidence'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_codeta_admin()
    )
  );

CREATE TABLE IF NOT EXISTS public.vehicle_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  number_plate text NOT NULL,
  category text NOT NULL,
  detail text NOT NULL,
  latitude double precision,
  longitude double precision,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.vehicle_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS vehicle_reports_insert_self ON public.vehicle_reports;
CREATE POLICY vehicle_reports_insert_self ON public.vehicle_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = auth.uid()
    AND public.has_codeta_role(auth.uid(), 'marshal')
  );
DROP POLICY IF EXISTS vehicle_reports_read_self_or_staff ON public.vehicle_reports;
CREATE POLICY vehicle_reports_read_self_or_staff ON public.vehicle_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.is_codeta_staff());
DROP POLICY IF EXISTS vehicle_reports_staff_update ON public.vehicle_reports;
CREATE POLICY vehicle_reports_staff_update ON public.vehicle_reports
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());

CREATE TABLE IF NOT EXISTS public.assistance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  rank_id uuid REFERENCES public.ranks(id) ON DELETE SET NULL,
  route_id uuid REFERENCES public.routes(id) ON DELETE SET NULL,
  category text NOT NULL,
  detail text NOT NULL,
  latitude double precision,
  longitude double precision,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.assistance_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS assistance_requests_insert_self ON public.assistance_requests;
CREATE POLICY assistance_requests_insert_self ON public.assistance_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    requester_id = auth.uid()
    AND public.has_codeta_role(auth.uid(), 'marshal')
  );
DROP POLICY IF EXISTS assistance_requests_read_self_or_staff ON public.assistance_requests;
CREATE POLICY assistance_requests_read_self_or_staff ON public.assistance_requests
  FOR SELECT TO authenticated
  USING (requester_id = auth.uid() OR public.is_codeta_staff());
DROP POLICY IF EXISTS assistance_requests_staff_update ON public.assistance_requests;
CREATE POLICY assistance_requests_staff_update ON public.assistance_requests
  FOR UPDATE TO authenticated
  USING (public.is_codeta_staff()) WITH CHECK (public.is_codeta_staff());

CREATE OR REPLACE FUNCTION public.enforce_load_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cap int;
  v_count int;
  v_day_start timestamptz;
  v_normalized_plate text;
BEGIN
  v_normalized_plate := upper(regexp_replace(btrim(NEW.number_plate), '\s+', ' ', 'g'));
  IF v_normalized_plate = '' THEN
    RAISE EXCEPTION 'number_plate is required';
  END IF;
  NEW.number_plate := v_normalized_plate;

  IF auth.uid() IS NOT NULL AND NEW.marshal_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'marshal_id must match the signed-in user';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_normalized_plate));

  SELECT coalesce(nullif(value::text, '')::numeric::int, 10)
    INTO v_cap
    FROM public.app_settings
   WHERE key = 'daily_load_cap';
  v_cap := coalesce(v_cap, 10);
  IF v_cap < 1 THEN
    RAISE EXCEPTION 'daily_load_cap must be positive';
  END IF;

  v_day_start := (date_trunc('day', now() AT TIME ZONE 'Africa/Johannesburg'))
    AT TIME ZONE 'Africa/Johannesburg';
  SELECT count(*) INTO v_count
    FROM public.loads
   WHERE upper(regexp_replace(btrim(number_plate), '\s+', ' ', 'g')) = v_normalized_plate
     AND recorded_at >= v_day_start;

  IF v_count >= v_cap THEN
    RAISE EXCEPTION '% has reached the daily cap of % loads', v_normalized_plate, v_cap
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
