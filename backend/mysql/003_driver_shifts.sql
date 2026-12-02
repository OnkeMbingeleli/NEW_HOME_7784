USE codeta_db;

CREATE TABLE IF NOT EXISTS codeta_drivers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  driver_code VARCHAR(32) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(50) DEFAULT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by CHAR(36) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY codeta_drivers_branch_code (branch_id, driver_code),
  KEY codeta_drivers_branch_active (branch_id, active, full_name),
  CONSTRAINT codeta_drivers_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_drivers_creator_fk FOREIGN KEY (created_by)
    REFERENCES codeta_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS codeta_driver_shifts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  branch_id CHAR(36) NOT NULL,
  driver_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) NOT NULL,
  marshal_id CHAR(36) NOT NULL,
  ended_by CHAR(36) DEFAULT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME DEFAULT NULL,
  KEY codeta_driver_shifts_driver_open (driver_id, ended_at),
  KEY codeta_driver_shifts_vehicle_open (vehicle_id, ended_at),
  KEY codeta_driver_shifts_branch_start (branch_id, started_at),
  CONSTRAINT codeta_driver_shifts_branch_fk FOREIGN KEY (branch_id)
    REFERENCES codeta_branches(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_driver_fk FOREIGN KEY (driver_id)
    REFERENCES codeta_drivers(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_vehicle_fk FOREIGN KEY (vehicle_id)
    REFERENCES codeta_vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_marshal_fk FOREIGN KEY (marshal_id)
    REFERENCES codeta_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT codeta_driver_shifts_ender_fk FOREIGN KEY (ended_by)
    REFERENCES codeta_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @codeta_driver_shift_column_exists := (
  SELECT COUNT(*)
    FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'codeta_loads'
     AND COLUMN_NAME = 'driver_shift_id'
);
SET @codeta_driver_shift_column_ddl := IF(
  @codeta_driver_shift_column_exists = 0,
  'ALTER TABLE codeta_loads ADD COLUMN driver_shift_id CHAR(36) DEFAULT NULL, ADD KEY codeta_loads_driver_shift (driver_shift_id), ADD CONSTRAINT codeta_loads_driver_shift_fk FOREIGN KEY (driver_shift_id) REFERENCES codeta_driver_shifts(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE codeta_driver_shift_column_statement FROM @codeta_driver_shift_column_ddl;
EXECUTE codeta_driver_shift_column_statement;
DEALLOCATE PREPARE codeta_driver_shift_column_statement;
