-- CODETA schema for Supabase (PostgreSQL). Ported from the MySQL scripts 001-004.
-- Safe to re-run. Run in the Supabase SQL editor or with `npm run db:migrate`.
-- Row Level Security is enabled on every table with NO policies, so the public
-- Supabase API (anon / authenticated keys) cannot read or write them. The CODETA
-- server connects with the database (postgres) role, which bypasses RLS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE codeta_profiles_status AS ENUM ('active','suspended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_user_roles_role AS ENUM ('master_key','super_admin','management','marshal','patroller','route_office','scanner');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_owners_status AS ENUM ('pending','approved','suspended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_loads_direction AS ENUM ('outbound','inbound');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_patrol_reports_report_type AS ENUM ('overload','misconduct','roadworthy','marshal_oversight');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_patrol_reports_severity AS ENUM ('low','medium','high');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_patrol_reports_status AS ENUM ('open','reviewed','resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_route_alerts_status AS ENUM ('open','acknowledged','resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_emergency_reports_status AS ENUM ('open','acknowledged','resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_vehicle_reports_status AS ENUM ('open','acknowledged','resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_assistance_requests_status AS ENUM ('open','acknowledged','resolved');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE codeta_dispatch_queue_status AS ENUM ('waiting','away','loaded','removed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION codeta_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

CREATE TABLE IF NOT EXISTS codeta_branches (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS codeta_routes (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  name VARCHAR(160) NOT NULL,
  code VARCHAR(40) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_routes_branch_code UNIQUE (branch_id, code),
  CONSTRAINT codeta_routes_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_ranks (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_ranks_branch_code UNIQUE (branch_id, code),
  CONSTRAINT codeta_ranks_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_profiles (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) DEFAULT NULL,
  surname VARCHAR(120) DEFAULT NULL,
  title VARCHAR(24) DEFAULT NULL,
  status codeta_profiles_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS codeta_user_roles (
  user_id uuid NOT NULL,
  role codeta_user_roles_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role),
  CONSTRAINT codeta_user_roles_profile_fk FOREIGN KEY (user_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_auth_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT codeta_auth_sessions_profile_fk FOREIGN KEY (user_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_login_attempts (
  email_hash CHAR(64) NOT NULL PRIMARY KEY,
  failed_attempts bigint NOT NULL DEFAULT 0,
  locked_until timestamptz DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS codeta_marshal_assignments (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  route_id uuid NOT NULL,
  rank_id uuid DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_assignments_user_fk FOREIGN KEY (user_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_owners (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  surname VARCHAR(120) NOT NULL,
  date_of_birth DATE DEFAULT NULL,
  id_number VARCHAR(50) NOT NULL,
  contact VARCHAR(50) NOT NULL,
  email VARCHAR(255) NOT NULL,
  status codeta_owners_status NOT NULL DEFAULT 'pending',
  owner_code VARCHAR(24) DEFAULT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_owners_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS codeta_vehicles (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  number_plate VARCHAR(24) NOT NULL UNIQUE,
  make VARCHAR(80) DEFAULT NULL,
  model VARCHAR(80) DEFAULT NULL,
  seats integer NOT NULL DEFAULT 15,
  primary_route_id uuid DEFAULT NULL,
  qr_token uuid NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_vehicles_owner_fk FOREIGN KEY (owner_id) REFERENCES codeta_owners(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicles_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_vehicles_route_fk FOREIGN KEY (primary_route_id) REFERENCES codeta_routes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_load_daily_counters (
  number_plate VARCHAR(24) NOT NULL,
  load_date DATE NOT NULL,
  load_count bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (number_plate, load_date)
);

CREATE TABLE IF NOT EXISTS codeta_patrol_reports (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patroller_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  rank_id uuid DEFAULT NULL,
  route_id uuid DEFAULT NULL,
  number_plate VARCHAR(24) DEFAULT NULL,
  report_type codeta_patrol_reports_report_type NOT NULL,
  severity codeta_patrol_reports_severity NOT NULL DEFAULT 'medium',
  pass_fail BOOLEAN DEFAULT NULL,
  description TEXT NOT NULL,
  status codeta_patrol_reports_status NOT NULL DEFAULT 'open',
  resolution_note TEXT DEFAULT NULL,
  evidence_paths jsonb NOT NULL,
  reviewed_by uuid DEFAULT NULL,
  reviewed_at timestamptz DEFAULT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_patrol_user_fk FOREIGN KEY (patroller_id) REFERENCES codeta_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_patrol_reviewer_fk FOREIGN KEY (reviewed_by) REFERENCES codeta_profiles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_patrol_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_patrol_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_patrol_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_route_alerts (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  marshal_id uuid NOT NULL,
  vehicle_id uuid DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  assigned_route_id uuid DEFAULT NULL,
  attempted_route_id uuid NOT NULL,
  description TEXT NOT NULL,
  status codeta_route_alerts_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_route_alerts_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_route_alerts_marshal_fk FOREIGN KEY (marshal_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_route_alerts_vehicle_fk FOREIGN KEY (vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_route_alerts_assigned_route_fk FOREIGN KEY (assigned_route_id) REFERENCES codeta_routes(id) ON DELETE SET NULL,
  CONSTRAINT codeta_route_alerts_attempted_route_fk FOREIGN KEY (attempted_route_id) REFERENCES codeta_routes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_emergency_reports (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  reporter_id uuid NOT NULL,
  rank_id uuid DEFAULT NULL,
  route_id uuid DEFAULT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude double precision DEFAULT NULL,
  longitude double precision DEFAULT NULL,
  status codeta_emergency_reports_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_emergency_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_emergency_reporter_fk FOREIGN KEY (reporter_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_emergency_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_emergency_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_vehicle_reports (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  vehicle_id uuid DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude double precision DEFAULT NULL,
  longitude double precision DEFAULT NULL,
  status codeta_vehicle_reports_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_vehicle_reports_user_fk FOREIGN KEY (reporter_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicle_reports_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicle_reports_vehicle_fk FOREIGN KEY (vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_assistance_requests (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  rank_id uuid DEFAULT NULL,
  route_id uuid DEFAULT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude double precision DEFAULT NULL,
  longitude double precision DEFAULT NULL,
  status codeta_assistance_requests_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_assistance_user_fk FOREIGN KEY (requester_id) REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assistance_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assistance_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_assistance_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_app_settings (
  setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
  setting_value jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS codeta_subhead_offices (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  name VARCHAR(120) NOT NULL,
  town VARCHAR(120) DEFAULT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  access_code_hash CHAR(64) NOT NULL,
  access_code_salt CHAR(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_subhead_route_unique UNIQUE (route_id),
  CONSTRAINT codeta_subhead_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE CASCADE,
  CONSTRAINT codeta_subhead_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_subhead_sessions (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id uuid NOT NULL,
  device_token_hash CHAR(64) NOT NULL UNIQUE,
  user_agent VARCHAR(250) DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_subhead_sessions_office_fk FOREIGN KEY (office_id) REFERENCES codeta_subhead_offices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_subhead_login_attempts (
  office_id uuid NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_subhead_attempts_office_fk FOREIGN KEY (office_id) REFERENCES codeta_subhead_offices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_route_services (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  pickup_point VARCHAR(160) NOT NULL,
  dropoff_point VARCHAR(160) NOT NULL,
  timetable_number VARCHAR(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_route_service_unique UNIQUE (branch_id, pickup_point, dropoff_point, timetable_number),
  CONSTRAINT codeta_route_services_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS codeta_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id uuid DEFAULT NULL,
  details jsonb DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_audit_actor_fk FOREIGN KEY (actor_id) REFERENCES codeta_profiles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_drivers (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  driver_code VARCHAR(32) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(50) DEFAULT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by uuid DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_drivers_branch_code UNIQUE (branch_id, driver_code),
  CONSTRAINT codeta_drivers_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_drivers_creator_fk FOREIGN KEY (created_by) REFERENCES codeta_profiles(id) ON DELETE SET NULL,
  id_number varchar(50) DEFAULT NULL,
  id_archived_at timestamptz DEFAULT NULL,
  CONSTRAINT codeta_drivers_id_number_unique UNIQUE (id_number)
);

CREATE TABLE IF NOT EXISTS codeta_driver_shifts (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  driver_id uuid NOT NULL,
  vehicle_id uuid NOT NULL,
  marshal_id uuid NOT NULL,
  ended_by uuid DEFAULT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz DEFAULT NULL,
  CONSTRAINT codeta_driver_shifts_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_driver_fk FOREIGN KEY (driver_id) REFERENCES codeta_drivers(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_vehicle_fk FOREIGN KEY (vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_marshal_fk FOREIGN KEY (marshal_id) REFERENCES codeta_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_ender_fk FOREIGN KEY (ended_by) REFERENCES codeta_profiles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_loads (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  branch_id uuid NOT NULL,
  rank_id uuid NOT NULL,
  route_id uuid NOT NULL,
  direction codeta_loads_direction NOT NULL DEFAULT 'outbound',
  seats_loaded integer NOT NULL,
  overload BOOLEAN NOT NULL DEFAULT FALSE,
  comment TEXT DEFAULT NULL,
  latitude double precision DEFAULT NULL,
  longitude double precision DEFAULT NULL,
  marshal_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_loads_vehicle_fk FOREIGN KEY (vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_loads_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_marshal_fk FOREIGN KEY (marshal_id) REFERENCES codeta_profiles(id) ON DELETE RESTRICT,
  driver_shift_id uuid DEFAULT NULL,
  CONSTRAINT codeta_loads_driver_shift_fk FOREIGN KEY (driver_shift_id) REFERENCES codeta_driver_shifts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS codeta_driver_id_archive (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  driver_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  driver_code VARCHAR(32) NOT NULL,
  id_number VARCHAR(50) NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  reason VARCHAR(80) NOT NULL DEFAULT 'inactive_60_days',
  CONSTRAINT codeta_driver_id_archive_driver_fk FOREIGN KEY (driver_id) REFERENCES codeta_drivers(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_id_archive_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS codeta_dispatch_queue (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL,
  route_id uuid NOT NULL,
  rank_id uuid NOT NULL,
  operating_date DATE NOT NULL,
  queue_number bigint NOT NULL,
  vehicle_id uuid NOT NULL,
  number_plate VARCHAR(24) NOT NULL,
  registered_by uuid NOT NULL,
  status codeta_dispatch_queue_status NOT NULL DEFAULT 'waiting',
  overtaken_count smallint NOT NULL DEFAULT 0,
  registered_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT codeta_queue_position UNIQUE (branch_id, route_id, rank_id, operating_date, queue_number),
  CONSTRAINT codeta_queue_branch_fk FOREIGN KEY (branch_id) REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_route_fk FOREIGN KEY (route_id) REFERENCES codeta_routes(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_rank_fk FOREIGN KEY (rank_id) REFERENCES codeta_ranks(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_vehicle_fk FOREIGN KEY (vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_registrar_fk FOREIGN KEY (registered_by) REFERENCES codeta_profiles(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS codeta_long_distance_passes (
  id uuid NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_number VARCHAR(64) NOT NULL UNIQUE,
  number_plate VARCHAR(24) NOT NULL,
  association_vehicle_id uuid DEFAULT NULL,
  association_member BOOLEAN NOT NULL DEFAULT FALSE,
  sold_by uuid NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sold_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz DEFAULT NULL,
  CONSTRAINT codeta_long_distance_vehicle_fk FOREIGN KEY (association_vehicle_id) REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_long_distance_seller_fk FOREIGN KEY (sold_by) REFERENCES codeta_profiles(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS codeta_routes_branch_name ON codeta_routes (branch_id, name);
CREATE INDEX IF NOT EXISTS codeta_user_roles_role ON codeta_user_roles (role);
CREATE INDEX IF NOT EXISTS codeta_auth_sessions_user_expiry ON codeta_auth_sessions (user_id, expires_at);
CREATE INDEX IF NOT EXISTS codeta_assignments_user ON codeta_marshal_assignments (user_id);
CREATE INDEX IF NOT EXISTS codeta_owners_branch_created ON codeta_owners (branch_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_vehicles_owner ON codeta_vehicles (owner_id);
CREATE INDEX IF NOT EXISTS codeta_loads_day_plate ON codeta_loads (number_plate, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_branch_date ON codeta_loads (branch_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_route_date ON codeta_loads (route_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_loads_rank_date ON codeta_loads (rank_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_patrol_branch_date ON codeta_patrol_reports (branch_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_patrol_owner_date ON codeta_patrol_reports (patroller_id, recorded_at);
CREATE INDEX IF NOT EXISTS codeta_route_alerts_branch_date ON codeta_route_alerts (branch_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_emergency_branch_date ON codeta_emergency_reports (branch_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_vehicle_reports_branch_date ON codeta_vehicle_reports (branch_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_assistance_branch_date ON codeta_assistance_requests (branch_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_subhead_sessions_office_seen ON codeta_subhead_sessions (office_id, last_seen_at);
CREATE INDEX IF NOT EXISTS codeta_subhead_attempts_lookup ON codeta_subhead_login_attempts (office_id, ip_hash, attempted_at);
CREATE INDEX IF NOT EXISTS codeta_audit_actor_date ON codeta_audit_log (actor_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_audit_entity_date ON codeta_audit_log (entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS codeta_drivers_branch_active ON codeta_drivers (branch_id, active, full_name);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_driver_open ON codeta_driver_shifts (driver_id, ended_at);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_vehicle_open ON codeta_driver_shifts (vehicle_id, ended_at);
CREATE INDEX IF NOT EXISTS codeta_driver_shifts_branch_start ON codeta_driver_shifts (branch_id, started_at);
CREATE INDEX IF NOT EXISTS codeta_driver_id_archive_driver ON codeta_driver_id_archive (driver_id, archived_at);
CREATE INDEX IF NOT EXISTS codeta_queue_active ON codeta_dispatch_queue (branch_id, route_id, rank_id, operating_date, status, queue_number);
CREATE INDEX IF NOT EXISTS codeta_queue_vehicle ON codeta_dispatch_queue (vehicle_id, operating_date, status);
CREATE INDEX IF NOT EXISTS codeta_long_distance_plate ON codeta_long_distance_passes (number_plate, active, sold_at);
CREATE INDEX IF NOT EXISTS codeta_loads_driver_shift ON codeta_loads (driver_shift_id);

DROP TRIGGER IF EXISTS codeta_profiles_set_updated_at ON codeta_profiles;
CREATE TRIGGER codeta_profiles_set_updated_at BEFORE UPDATE ON codeta_profiles
  FOR EACH ROW EXECUTE FUNCTION codeta_set_updated_at();

DROP TRIGGER IF EXISTS codeta_subhead_offices_set_updated_at ON codeta_subhead_offices;
CREATE TRIGGER codeta_subhead_offices_set_updated_at BEFORE UPDATE ON codeta_subhead_offices
  FOR EACH ROW EXECUTE FUNCTION codeta_set_updated_at();

DROP TRIGGER IF EXISTS codeta_drivers_set_updated_at ON codeta_drivers;
CREATE TRIGGER codeta_drivers_set_updated_at BEFORE UPDATE ON codeta_drivers
  FOR EACH ROW EXECUTE FUNCTION codeta_set_updated_at();

DROP TRIGGER IF EXISTS codeta_dispatch_queue_set_updated_at ON codeta_dispatch_queue;
CREATE TRIGGER codeta_dispatch_queue_set_updated_at BEFORE UPDATE ON codeta_dispatch_queue
  FOR EACH ROW EXECUTE FUNCTION codeta_set_updated_at();

-- Lock down the public API.
ALTER TABLE codeta_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_ranks ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_marshal_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_load_daily_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_patrol_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_route_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_emergency_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_vehicle_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_assistance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_subhead_offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_subhead_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_subhead_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_route_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_driver_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_loads ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_driver_id_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_dispatch_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE codeta_long_distance_passes ENABLE ROW LEVEL SECURITY;

INSERT INTO codeta_branches (id, name, code)
VALUES ('00000000-0000-4000-8000-000000000001', 'Kuwait Branch', 'KWT')
ON CONFLICT DO NOTHING;

INSERT INTO codeta_ranks (id, branch_id, name, code) VALUES
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Rank A', 'A'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Rank B', 'B'),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000001', 'Rank C', 'C'),
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000001', 'Rank D', 'D'),
  ('00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000001', 'Rank E', 'E'),
  ('00000000-0000-4000-8000-000000000016', '00000000-0000-4000-8000-000000000001', 'Rank F', 'F')
ON CONFLICT DO NOTHING;

INSERT INTO codeta_app_settings (setting_key, setting_value)
VALUES ('daily_load_cap', '8'::jsonb), ('inspection_form_enabled', 'true'::jsonb)
ON CONFLICT DO NOTHING;
