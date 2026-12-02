-- PostgreSQL equivalent of the CODETA schema in backend/mysql/001-004.
-- Kept under codeta_* names so it can coexist with the older public schema.
CREATE TABLE IF NOT EXISTS public.codeta_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  code varchar(20) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.codeta_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  name varchar(160) NOT NULL,
  code varchar(40) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_routes_branch_code UNIQUE (branch_id, code)
);
CREATE INDEX IF NOT EXISTS codeta_routes_branch_name
  ON public.codeta_routes (branch_id, name);

CREATE TABLE IF NOT EXISTS public.codeta_ranks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  code varchar(20) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_ranks_branch_code UNIQUE (branch_id, code)
);

CREATE TABLE IF NOT EXISTS public.codeta_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL UNIQUE,
  password_hash varchar(255) NOT NULL,
  full_name varchar(120),
  surname varchar(120),
  title varchar(24),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.codeta_user_roles (
  user_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN (
    'master_key', 'super_admin', 'management', 'marshal', 'patroller',
    'route_office', 'scanner'
  )),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
CREATE INDEX IF NOT EXISTS codeta_user_roles_role ON public.codeta_user_roles (role);

CREATE TABLE IF NOT EXISTS public.codeta_auth_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS codeta_auth_sessions_user_expiry
  ON public.codeta_auth_sessions (user_id, expires_at);

CREATE TABLE IF NOT EXISTS public.codeta_login_attempts (
  email_hash char(64) PRIMARY KEY,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until timestamptz
);

CREATE TABLE IF NOT EXISTS public.codeta_marshal_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES public.codeta_routes(id) ON DELETE CASCADE,
  rank_id uuid REFERENCES public.codeta_ranks(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_assignments_user
  ON public.codeta_marshal_assignments (user_id);

CREATE TABLE IF NOT EXISTS public.codeta_owners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  full_name varchar(120) NOT NULL,
  surname varchar(120) NOT NULL,
  date_of_birth date,
  id_number varchar(50) NOT NULL,
  contact varchar(50) NOT NULL,
  email varchar(255) NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'suspended')),
  owner_code varchar(24) UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_owners_branch_created
  ON public.codeta_owners (branch_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.codeta_owners(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  number_plate varchar(24) NOT NULL UNIQUE,
  make varchar(80),
  model varchar(80),
  seats smallint NOT NULL DEFAULT 15 CHECK (seats >= 0),
  primary_route_id uuid REFERENCES public.codeta_routes(id) ON DELETE SET NULL,
  qr_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_vehicles_owner ON public.codeta_vehicles (owner_id);

CREATE TABLE IF NOT EXISTS public.codeta_loads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid REFERENCES public.codeta_vehicles(id) ON DELETE SET NULL,
  number_plate varchar(24) NOT NULL,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  rank_id uuid NOT NULL REFERENCES public.codeta_ranks(id) ON DELETE RESTRICT,
  route_id uuid NOT NULL REFERENCES public.codeta_routes(id) ON DELETE RESTRICT,
  direction text NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'inbound')),
  seats_loaded smallint NOT NULL CHECK (seats_loaded >= 0),
  overload boolean NOT NULL DEFAULT false,
  comment text,
  latitude double precision,
  longitude double precision,
  marshal_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE RESTRICT,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_loads_day_plate ON public.codeta_loads (number_plate, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_branch_date ON public.codeta_loads (branch_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_route_date ON public.codeta_loads (route_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_rank_date ON public.codeta_loads (rank_id, recorded_at);

CREATE TABLE IF NOT EXISTS public.codeta_load_daily_counters (
  number_plate varchar(24) NOT NULL,
  load_date date NOT NULL,
  load_count integer NOT NULL DEFAULT 0 CHECK (load_count >= 0),
  PRIMARY KEY (number_plate, load_date)
);

CREATE TABLE IF NOT EXISTS public.codeta_patrol_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patroller_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  rank_id uuid REFERENCES public.codeta_ranks(id) ON DELETE SET NULL,
  route_id uuid REFERENCES public.codeta_routes(id) ON DELETE SET NULL,
  number_plate varchar(24),
  report_type text NOT NULL
    CHECK (report_type IN ('overload', 'misconduct', 'roadworthy', 'marshal_oversight')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
  pass_fail boolean,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  resolution_note text,
  evidence_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by uuid REFERENCES public.codeta_profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_patrol_branch_date
  ON public.codeta_patrol_reports (branch_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_patrol_owner_date
  ON public.codeta_patrol_reports (patroller_id, recorded_at);

CREATE TABLE IF NOT EXISTS public.codeta_route_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  marshal_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.codeta_vehicles(id) ON DELETE SET NULL,
  number_plate varchar(24) NOT NULL,
  assigned_route_id uuid REFERENCES public.codeta_routes(id) ON DELETE SET NULL,
  attempted_route_id uuid NOT NULL REFERENCES public.codeta_routes(id) ON DELETE CASCADE,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_route_alerts_branch_date
  ON public.codeta_route_alerts (branch_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_emergency_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  rank_id uuid REFERENCES public.codeta_ranks(id) ON DELETE SET NULL,
  route_id uuid REFERENCES public.codeta_routes(id) ON DELETE SET NULL,
  category varchar(60) NOT NULL,
  detail text NOT NULL,
  latitude double precision,
  longitude double precision,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_emergency_branch_date
  ON public.codeta_emergency_reports (branch_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_vehicle_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.codeta_vehicles(id) ON DELETE SET NULL,
  number_plate varchar(24) NOT NULL,
  category varchar(60) NOT NULL,
  detail text NOT NULL,
  latitude double precision,
  longitude double precision,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_vehicle_reports_branch_date
  ON public.codeta_vehicle_reports (branch_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_assistance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  rank_id uuid REFERENCES public.codeta_ranks(id) ON DELETE SET NULL,
  route_id uuid REFERENCES public.codeta_routes(id) ON DELETE SET NULL,
  category varchar(60) NOT NULL,
  detail text NOT NULL,
  latitude double precision,
  longitude double precision,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_assistance_branch_date
  ON public.codeta_assistance_requests (branch_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_app_settings (
  setting_key varchar(100) PRIMARY KEY,
  setting_value jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.codeta_subhead_offices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL UNIQUE REFERENCES public.codeta_routes(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  town varchar(120),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  access_code_hash char(64) NOT NULL,
  access_code_salt char(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.codeta_subhead_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id uuid NOT NULL REFERENCES public.codeta_subhead_offices(id) ON DELETE CASCADE,
  device_token_hash char(64) NOT NULL UNIQUE,
  user_agent varchar(250),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_subhead_sessions_office_seen
  ON public.codeta_subhead_sessions (office_id, last_seen_at);

CREATE TABLE IF NOT EXISTS public.codeta_subhead_login_attempts (
  office_id uuid NOT NULL REFERENCES public.codeta_subhead_offices(id) ON DELETE CASCADE,
  ip_hash char(64) NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_subhead_attempts_lookup
  ON public.codeta_subhead_login_attempts (office_id, ip_hash, attempted_at);

CREATE TABLE IF NOT EXISTS public.codeta_route_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE CASCADE,
  pickup_point varchar(160) NOT NULL,
  dropoff_point varchar(160) NOT NULL,
  timetable_number varchar(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_route_service_unique
    UNIQUE (branch_id, pickup_point, dropoff_point, timetable_number)
);

CREATE TABLE IF NOT EXISTS public.codeta_audit_log (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  actor_id uuid REFERENCES public.codeta_profiles(id) ON DELETE SET NULL,
  action varchar(80) NOT NULL,
  entity_type varchar(80) NOT NULL,
  entity_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codeta_audit_actor_date
  ON public.codeta_audit_log (actor_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_audit_entity_date
  ON public.codeta_audit_log (entity_type, entity_id, created_at);

CREATE TABLE IF NOT EXISTS public.codeta_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  driver_code varchar(32) NOT NULL,
  full_name varchar(160) NOT NULL,
  phone varchar(50),
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.codeta_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  id_number varchar(50),
  id_archived_at timestamptz,
  CONSTRAINT codeta_drivers_branch_code UNIQUE (branch_id, driver_code),
  CONSTRAINT codeta_drivers_id_number_unique UNIQUE (id_number)
);
CREATE INDEX IF NOT EXISTS codeta_drivers_branch_active
  ON public.codeta_drivers (branch_id, active, full_name);

CREATE TABLE IF NOT EXISTS public.codeta_driver_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  driver_id uuid NOT NULL REFERENCES public.codeta_drivers(id) ON DELETE RESTRICT,
  vehicle_id uuid NOT NULL REFERENCES public.codeta_vehicles(id) ON DELETE RESTRICT,
  marshal_id uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE RESTRICT,
  ended_by uuid REFERENCES public.codeta_profiles(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_driver_open
  ON public.codeta_driver_shifts (driver_id, ended_at);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_vehicle_open
  ON public.codeta_driver_shifts (vehicle_id, ended_at);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_branch_start
  ON public.codeta_driver_shifts (branch_id, started_at);

ALTER TABLE public.codeta_loads
  ADD COLUMN IF NOT EXISTS driver_shift_id uuid
    REFERENCES public.codeta_driver_shifts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS codeta_loads_driver_shift
  ON public.codeta_loads (driver_shift_id);

CREATE TABLE IF NOT EXISTS public.codeta_driver_id_archive (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  driver_id uuid NOT NULL REFERENCES public.codeta_drivers(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  driver_code varchar(32) NOT NULL,
  id_number varchar(50) NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  reason varchar(80) NOT NULL DEFAULT 'inactive_60_days'
);
CREATE INDEX IF NOT EXISTS codeta_driver_id_archive_driver
  ON public.codeta_driver_id_archive (driver_id, archived_at);

CREATE TABLE IF NOT EXISTS public.codeta_dispatch_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.codeta_branches(id) ON DELETE RESTRICT,
  route_id uuid NOT NULL REFERENCES public.codeta_routes(id) ON DELETE RESTRICT,
  rank_id uuid NOT NULL REFERENCES public.codeta_ranks(id) ON DELETE RESTRICT,
  operating_date date NOT NULL,
  queue_number integer NOT NULL CHECK (queue_number >= 0),
  vehicle_id uuid NOT NULL REFERENCES public.codeta_vehicles(id) ON DELETE RESTRICT,
  number_plate varchar(24) NOT NULL,
  registered_by uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'away', 'loaded', 'removed')),
  overtaken_count smallint NOT NULL DEFAULT 0 CHECK (overtaken_count >= 0),
  registered_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_queue_position
    UNIQUE (branch_id, route_id, rank_id, operating_date, queue_number)
);
CREATE INDEX IF NOT EXISTS codeta_queue_active
  ON public.codeta_dispatch_queue (branch_id, route_id, rank_id, operating_date, status, queue_number);
CREATE INDEX IF NOT EXISTS codeta_queue_vehicle
  ON public.codeta_dispatch_queue (vehicle_id, operating_date, status);

CREATE TABLE IF NOT EXISTS public.codeta_long_distance_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_number varchar(64) NOT NULL UNIQUE,
  number_plate varchar(24) NOT NULL,
  association_vehicle_id uuid REFERENCES public.codeta_vehicles(id) ON DELETE SET NULL,
  association_member boolean NOT NULL DEFAULT false,
  sold_by uuid NOT NULL REFERENCES public.codeta_profiles(id) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT true,
  sold_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS codeta_long_distance_plate
  ON public.codeta_long_distance_passes (number_plate, active, sold_at);

CREATE OR REPLACE FUNCTION public.codeta_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.codeta_set_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS codeta_profiles_set_updated_at ON public.codeta_profiles;
CREATE TRIGGER codeta_profiles_set_updated_at
  BEFORE UPDATE ON public.codeta_profiles
  FOR EACH ROW EXECUTE FUNCTION public.codeta_set_updated_at();
DROP TRIGGER IF EXISTS codeta_subhead_offices_set_updated_at ON public.codeta_subhead_offices;
CREATE TRIGGER codeta_subhead_offices_set_updated_at
  BEFORE UPDATE ON public.codeta_subhead_offices
  FOR EACH ROW EXECUTE FUNCTION public.codeta_set_updated_at();
DROP TRIGGER IF EXISTS codeta_drivers_set_updated_at ON public.codeta_drivers;
CREATE TRIGGER codeta_drivers_set_updated_at
  BEFORE UPDATE ON public.codeta_drivers
  FOR EACH ROW EXECUTE FUNCTION public.codeta_set_updated_at();
DROP TRIGGER IF EXISTS codeta_dispatch_queue_set_updated_at ON public.codeta_dispatch_queue;
CREATE TRIGGER codeta_dispatch_queue_set_updated_at
  BEFORE UPDATE ON public.codeta_dispatch_queue
  FOR EACH ROW EXECUTE FUNCTION public.codeta_set_updated_at();

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'codeta_branches', 'codeta_routes', 'codeta_ranks', 'codeta_profiles',
    'codeta_user_roles', 'codeta_auth_sessions', 'codeta_login_attempts',
    'codeta_marshal_assignments', 'codeta_owners', 'codeta_vehicles',
    'codeta_loads', 'codeta_load_daily_counters', 'codeta_patrol_reports',
    'codeta_route_alerts', 'codeta_emergency_reports', 'codeta_vehicle_reports',
    'codeta_assistance_requests', 'codeta_app_settings', 'codeta_subhead_offices',
    'codeta_subhead_sessions', 'codeta_subhead_login_attempts',
    'codeta_route_services', 'codeta_audit_log', 'codeta_drivers',
    'codeta_driver_shifts', 'codeta_driver_id_archive', 'codeta_dispatch_queue',
    'codeta_long_distance_passes'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', table_name);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', table_name);
  END LOOP;
END;
$$;
GRANT USAGE, SELECT ON SEQUENCE public.codeta_audit_log_id_seq TO service_role;

INSERT INTO public.codeta_branches (id, name, code)
VALUES ('00000000-0000-4000-8000-000000000001', 'Kuwait Branch', 'KWT')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.codeta_ranks (id, branch_id, name, code)
SELECT seed.id::uuid, branch.id, seed.name, seed.code
FROM public.codeta_branches AS branch
CROSS JOIN (VALUES
  ('00000000-0000-4000-8000-000000000011', 'Rank A', 'A'),
  ('00000000-0000-4000-8000-000000000012', 'Rank B', 'B'),
  ('00000000-0000-4000-8000-000000000013', 'Rank C', 'C'),
  ('00000000-0000-4000-8000-000000000014', 'Rank D', 'D'),
  ('00000000-0000-4000-8000-000000000015', 'Rank E', 'E'),
  ('00000000-0000-4000-8000-000000000016', 'Rank F', 'F')
) AS seed(id, name, code)
WHERE branch.code = 'KWT'
ON CONFLICT (branch_id, code) DO NOTHING;

INSERT INTO public.codeta_app_settings (setting_key, setting_value)
VALUES ('daily_load_cap', '8'::jsonb), ('inspection_form_enabled', 'true'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;
