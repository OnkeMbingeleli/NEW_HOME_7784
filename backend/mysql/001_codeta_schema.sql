USE codeta_db;

CREATE TABLE IF NOT EXISTS codeta_branches (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_routes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  code VARCHAR(40) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_routes_branch_code (branch_id, code),
  KEY codeta_routes_branch_name (branch_id, name),
  CONSTRAINT codeta_routes_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_ranks (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_ranks_branch_code (branch_id, code),
  CONSTRAINT codeta_ranks_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_profiles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) DEFAULT NULL,
  surname VARCHAR(120) DEFAULT NULL,
  title VARCHAR(24) DEFAULT NULL,
  status ENUM('active','suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_user_roles (
  user_id CHAR(36) NOT NULL,
  role ENUM('master_key','super_admin','management','marshal','patroller') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role),
  KEY codeta_user_roles_role (role),
  CONSTRAINT codeta_user_roles_profile_fk FOREIGN KEY (user_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_auth_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  KEY codeta_auth_sessions_user_expiry (user_id, expires_at),
  CONSTRAINT codeta_auth_sessions_profile_fk FOREIGN KEY (user_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_login_attempts (
  email_hash CHAR(64) NOT NULL PRIMARY KEY,
  failed_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_marshal_assignments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  route_id CHAR(36) NOT NULL,
  rank_id CHAR(36) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_assignments_user (user_id),
  CONSTRAINT codeta_assignments_user_fk FOREIGN KEY (user_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assignments_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_owners (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  surname VARCHAR(120) NOT NULL,
  date_of_birth DATE DEFAULT NULL,
  id_number VARCHAR(50) NOT NULL,
  contact VARCHAR(50) NOT NULL,
  email VARCHAR(255) NOT NULL,
  status ENUM('pending','approved','suspended') NOT NULL DEFAULT 'pending',
  owner_code VARCHAR(24) DEFAULT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_owners_branch_created (branch_id, created_at),
  CONSTRAINT codeta_owners_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_vehicles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  number_plate VARCHAR(24) NOT NULL UNIQUE,
  make VARCHAR(80) DEFAULT NULL,
  model VARCHAR(80) DEFAULT NULL,
  seats SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  primary_route_id CHAR(36) DEFAULT NULL,
  qr_token CHAR(36) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_vehicles_owner (owner_id),
  CONSTRAINT codeta_vehicles_owner_fk FOREIGN KEY (owner_id)
    REFERENCES codeta_owners(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicles_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_vehicles_route_fk FOREIGN KEY (primary_route_id)
    REFERENCES codeta_routes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_loads (
  id CHAR(36) NOT NULL PRIMARY KEY,
  vehicle_id CHAR(36) DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  rank_id CHAR(36) NOT NULL,
  route_id CHAR(36) NOT NULL,
  direction ENUM('outbound','inbound') NOT NULL DEFAULT 'outbound',
  seats_loaded SMALLINT UNSIGNED NOT NULL,
  overload BOOLEAN NOT NULL DEFAULT FALSE,
  comment TEXT DEFAULT NULL,
  latitude DOUBLE DEFAULT NULL,
  longitude DOUBLE DEFAULT NULL,
  marshal_id CHAR(36) NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_loads_day_plate (number_plate, recorded_at),
  KEY codeta_loads_branch_date (branch_id, recorded_at),
  KEY codeta_loads_route_date (route_id, recorded_at),
  KEY codeta_loads_rank_date (rank_id, recorded_at),
  CONSTRAINT codeta_loads_vehicle_fk FOREIGN KEY (vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_loads_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_loads_marshal_fk FOREIGN KEY (marshal_id)
    REFERENCES codeta_profiles(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_load_daily_counters (
  number_plate VARCHAR(24) NOT NULL,
  load_date DATE NOT NULL,
  load_count INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (number_plate, load_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_patrol_reports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  patroller_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  rank_id CHAR(36) DEFAULT NULL,
  route_id CHAR(36) DEFAULT NULL,
  number_plate VARCHAR(24) DEFAULT NULL,
  report_type ENUM('overload','misconduct','roadworthy','marshal_oversight') NOT NULL,
  severity ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  pass_fail BOOLEAN DEFAULT NULL,
  description TEXT NOT NULL,
  status ENUM('open','reviewed','resolved') NOT NULL DEFAULT 'open',
  resolution_note TEXT DEFAULT NULL,
  evidence_paths JSON NOT NULL,
  reviewed_by CHAR(36) DEFAULT NULL,
  reviewed_at DATETIME DEFAULT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_patrol_branch_date (branch_id, recorded_at),
  KEY codeta_patrol_owner_date (patroller_id, recorded_at),
  CONSTRAINT codeta_patrol_user_fk FOREIGN KEY (patroller_id)
    REFERENCES codeta_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_patrol_reviewer_fk FOREIGN KEY (reviewed_by)
    REFERENCES codeta_profiles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_patrol_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_patrol_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_patrol_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_route_alerts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  marshal_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  assigned_route_id CHAR(36) DEFAULT NULL,
  attempted_route_id CHAR(36) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_route_alerts_branch_date (branch_id, created_at),
  CONSTRAINT codeta_route_alerts_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_route_alerts_marshal_fk FOREIGN KEY (marshal_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_route_alerts_vehicle_fk FOREIGN KEY (vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_route_alerts_assigned_route_fk FOREIGN KEY (assigned_route_id)
    REFERENCES codeta_routes(id) ON DELETE SET NULL,
  CONSTRAINT codeta_route_alerts_attempted_route_fk FOREIGN KEY (attempted_route_id)
    REFERENCES codeta_routes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_emergency_reports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  reporter_id CHAR(36) NOT NULL,
  rank_id CHAR(36) DEFAULT NULL,
  route_id CHAR(36) DEFAULT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude DOUBLE DEFAULT NULL,
  longitude DOUBLE DEFAULT NULL,
  status ENUM('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_emergency_branch_date (branch_id, created_at),
  CONSTRAINT codeta_emergency_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_emergency_reporter_fk FOREIGN KEY (reporter_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_emergency_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_emergency_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_vehicle_reports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  reporter_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) DEFAULT NULL,
  number_plate VARCHAR(24) NOT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude DOUBLE DEFAULT NULL,
  longitude DOUBLE DEFAULT NULL,
  status ENUM('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_vehicle_reports_branch_date (branch_id, created_at),
  CONSTRAINT codeta_vehicle_reports_user_fk FOREIGN KEY (reporter_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicle_reports_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_vehicle_reports_vehicle_fk FOREIGN KEY (vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_assistance_requests (
  id CHAR(36) NOT NULL PRIMARY KEY,
  requester_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  rank_id CHAR(36) DEFAULT NULL,
  route_id CHAR(36) DEFAULT NULL,
  category VARCHAR(60) NOT NULL,
  detail TEXT NOT NULL,
  latitude DOUBLE DEFAULT NULL,
  longitude DOUBLE DEFAULT NULL,
  status ENUM('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_assistance_branch_date (branch_id, created_at),
  CONSTRAINT codeta_assistance_user_fk FOREIGN KEY (requester_id)
    REFERENCES codeta_profiles(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assistance_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE,
  CONSTRAINT codeta_assistance_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE SET NULL,
  CONSTRAINT codeta_assistance_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_app_settings (
  setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
  setting_value JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_subhead_offices (
  id CHAR(36) NOT NULL PRIMARY KEY,
  route_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  town VARCHAR(120) DEFAULT NULL,
  lat DOUBLE NOT NULL,
  lng DOUBLE NOT NULL,
  access_code_hash CHAR(64) NOT NULL,
  access_code_salt CHAR(32) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_subhead_route_unique (route_id),
  CONSTRAINT codeta_subhead_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE CASCADE,
  CONSTRAINT codeta_subhead_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_subhead_sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  office_id CHAR(36) NOT NULL,
  device_token_hash CHAR(64) NOT NULL UNIQUE,
  user_agent VARCHAR(250) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_subhead_sessions_office_seen (office_id, last_seen_at),
  CONSTRAINT codeta_subhead_sessions_office_fk FOREIGN KEY (office_id)
    REFERENCES codeta_subhead_offices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_subhead_login_attempts (
  office_id CHAR(36) NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_subhead_attempts_lookup (office_id, ip_hash, attempted_at),
  CONSTRAINT codeta_subhead_attempts_office_fk FOREIGN KEY (office_id)
    REFERENCES codeta_subhead_offices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_route_services (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  pickup_point VARCHAR(160) NOT NULL,
  dropoff_point VARCHAR(160) NOT NULL,
  timetable_number VARCHAR(32) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_route_service_unique (branch_id, pickup_point, dropoff_point, timetable_number),
  CONSTRAINT codeta_route_services_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id CHAR(36) DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id CHAR(36) DEFAULT NULL,
  details JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY codeta_audit_actor_date (actor_id, created_at),
  KEY codeta_audit_entity_date (entity_type, entity_id, created_at),
  CONSTRAINT codeta_audit_actor_fk FOREIGN KEY (actor_id)
    REFERENCES codeta_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO codeta_branches (id, name, code)
VALUES ('00000000-0000-4000-8000-000000000001', 'Kuwait Branch', 'KWT');

INSERT IGNORE INTO codeta_ranks (id, branch_id, name, code)
VALUES
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Rank A', 'A'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Rank B', 'B'),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000001', 'Rank C', 'C'),
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000001', 'Rank D', 'D'),
  ('00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000001', 'Rank E', 'E'),
  ('00000000-0000-4000-8000-000000000016', '00000000-0000-4000-8000-000000000001', 'Rank F', 'F');

INSERT IGNORE INTO codeta_app_settings (setting_key, setting_value)
VALUES ('daily_load_cap', '8'), ('inspection_form_enabled', 'true');
