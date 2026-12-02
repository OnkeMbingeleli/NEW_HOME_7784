USE codeta_db;

ALTER TABLE codeta_user_roles
  MODIFY COLUMN role ENUM(
    'master_key',
    'super_admin',
    'management',
    'marshal',
    'patroller',
    'route_office',
    'scanner'
  ) NOT NULL;

SET @codeta_driver_id_number_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'codeta_drivers'
     AND COLUMN_NAME = 'id_number'
);
SET @codeta_driver_id_number_ddl := IF(
  @codeta_driver_id_number_exists = 0,
  'ALTER TABLE codeta_drivers ADD COLUMN id_number VARCHAR(50) DEFAULT NULL, ADD COLUMN id_archived_at DATETIME DEFAULT NULL',
  'SELECT 1'
);
PREPARE codeta_driver_id_number_statement FROM @codeta_driver_id_number_ddl;
EXECUTE codeta_driver_id_number_statement;
DEALLOCATE PREPARE codeta_driver_id_number_statement;

SET @codeta_driver_id_number_index_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'codeta_drivers'
     AND INDEX_NAME = 'codeta_drivers_id_number_unique'
);
SET @codeta_driver_id_number_index_ddl := IF(
  @codeta_driver_id_number_index_exists = 0,
  'ALTER TABLE codeta_drivers ADD UNIQUE KEY codeta_drivers_id_number_unique (id_number)',
  'SELECT 1'
);
PREPARE codeta_driver_id_number_index_statement FROM @codeta_driver_id_number_index_ddl;
EXECUTE codeta_driver_id_number_index_statement;
DEALLOCATE PREPARE codeta_driver_id_number_index_statement;

CREATE TABLE IF NOT EXISTS codeta_driver_id_archive (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  driver_id CHAR(36) NOT NULL,
  branch_id CHAR(36) NOT NULL,
  driver_code VARCHAR(32) NOT NULL,
  id_number VARCHAR(50) NOT NULL,
  archived_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reason VARCHAR(80) NOT NULL DEFAULT 'inactive_60_days',
  KEY codeta_driver_id_archive_driver (driver_id, archived_at),
  CONSTRAINT codeta_driver_id_archive_driver_fk FOREIGN KEY (driver_id)
    REFERENCES codeta_drivers(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_id_archive_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_dispatch_queue (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  route_id CHAR(36) NOT NULL,
  rank_id CHAR(36) NOT NULL,
  operating_date DATE NOT NULL,
  queue_number INT UNSIGNED NOT NULL,
  vehicle_id CHAR(36) NOT NULL,
  number_plate VARCHAR(24) NOT NULL,
  registered_by CHAR(36) NOT NULL,
  status ENUM('waiting','away','loaded','removed') NOT NULL DEFAULT 'waiting',
  overtaken_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_queue_position (branch_id, route_id, rank_id, operating_date, queue_number),
  KEY codeta_queue_active (branch_id, route_id, rank_id, operating_date, status, queue_number),
  KEY codeta_queue_vehicle (vehicle_id, operating_date, status),
  CONSTRAINT codeta_queue_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_route_fk FOREIGN KEY (route_id)
    REFERENCES codeta_routes(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_rank_fk FOREIGN KEY (rank_id)
    REFERENCES codeta_ranks(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_vehicle_fk FOREIGN KEY (vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_queue_registrar_fk FOREIGN KEY (registered_by)
    REFERENCES codeta_profiles(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_long_distance_passes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  paper_number VARCHAR(64) NOT NULL UNIQUE,
  number_plate VARCHAR(24) NOT NULL,
  association_vehicle_id CHAR(36) DEFAULT NULL,
  association_member BOOLEAN NOT NULL DEFAULT FALSE,
  sold_by CHAR(36) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sold_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at DATETIME DEFAULT NULL,
  KEY codeta_long_distance_plate (number_plate, active, sold_at),
  CONSTRAINT codeta_long_distance_vehicle_fk FOREIGN KEY (association_vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE SET NULL,
  CONSTRAINT codeta_long_distance_seller_fk FOREIGN KEY (sold_by)
    REFERENCES codeta_profiles(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
